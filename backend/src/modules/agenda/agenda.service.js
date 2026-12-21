const prisma = require('../../config/prisma');
const AppError = require('../../utils/appError');
const { logAction } = require('../../utils/audit');
const { addDays, formatDbDate, getTodayString, getWeekStart, parseDbDate } = require('../../utils/dates');

const BLOCK_COUNT = 8;
const RECESS_AFTER_BLOCK = 4;
const PERIOD_OFFSET_DAYS = { WEEKLY: 4, BIWEEKLY: 11 };
const PERIOD_LABELS = { WEEKLY: 'semanal', BIWEEKLY: 'quincenal' };

function getDayOfWeekFromDate(dateStr) {
  const date = new Date(`${dateStr}T12:00:00`);
  return ((date.getDay() + 6) % 7) + 1;
}

function isEditLocked(editDeadline, today = getTodayString()) {
  return today > editDeadline;
}

async function getTeacherAgendasOverview(teacherId, { page, limit }) {
  const where = { teacherId };
  const [rows, total] = await Promise.all([
    prisma.agenda.findMany({
      where,
      include: { _count: { select: { cells: true } } },
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.agenda.count({ where }),
  ]);

  return {
    rows: rows.map((agenda) => {
      const startDate = formatDbDate(agenda.startDate);
      return {
        id: agenda.id,
        period: agenda.period,
        startDate,
        endDate: formatDbDate(agenda.endDate),
        isPublished: agenda.isPublished,
        isLocked: isEditLocked(startDate),
        cellsCount: agenda._count.cells,
        updatedAt: agenda.updatedAt,
      };
    }),
    total,
    page,
    limit,
  };
}

async function getTeacherWeek(teacherId, { startDate, period }) {
  const cleanStart = getWeekStart(startDate || getTodayString());
  const cleanEnd = addDays(cleanStart, PERIOD_OFFSET_DAYS[period]);

  const [existing, scheduleBlocks] = await Promise.all([
    prisma.agenda.findUnique({
      where: {
        teacherId_startDate_endDate: {
          teacherId,
          startDate: parseDbDate(cleanStart),
          endDate: parseDbDate(cleanEnd),
        },
      },
      include: {
        cells: { orderBy: [{ date: 'asc' }, { blockNumber: 'asc' }] },
        notes: true,
      },
    }),
    prisma.scheduleBlock.findMany({
      where: { teacherId },
      include: {
        group: { select: { id: true, name: true, grade: true, section: true } },
        subject: { select: { id: true, name: true } },
      },
      orderBy: [{ dayOfWeek: 'asc' }, { blockNumber: 'asc' }],
    }),
  ]);

  const groupsMap = new Map();
  for (const slot of scheduleBlocks) {
    if (slot.group && !groupsMap.has(slot.group.id)) {
      groupsMap.set(slot.group.id, { id: slot.group.id, name: slot.group.name });
    }
  }

  return {
    agenda: {
      id: existing?.id ?? null,
      period: existing?.period ?? period,
      startDate: cleanStart,
      endDate: cleanEnd,
      isPublished: existing?.isPublished ?? false,
      isLocked: isEditLocked(cleanStart),
      editDeadline: cleanStart,
      updatedAt: existing?.updatedAt ?? null,
    },
    scheduleBlocks: scheduleBlocks.map((slot) => ({
      dayOfWeek: slot.dayOfWeek,
      blockNumber: slot.blockNumber,
      group: slot.group,
      subject: slot.subject,
    })),
    cells: (existing?.cells ?? []).map((cell) => ({
      id: cell.id,
      date: formatDbDate(cell.date),
      blockNumber: cell.blockNumber,
      blockSpan: cell.blockSpan,
      groupId: cell.groupId,
      subjectId: cell.subjectId,
      activityType: cell.activityType,
      description: cell.description,
    })),
    notes: (existing?.notes ?? []).map((row) => ({
      groupId: row.groupId,
      note: row.note,
    })),
    groups: [...groupsMap.values()],
  };
}

async function saveTeacherWeek(teacher, payload) {
  const cleanStart = payload.startDate;
  const expectedEnd = addDays(cleanStart, PERIOD_OFFSET_DAYS[payload.period]);

  if (cleanStart !== getWeekStart(cleanStart) || payload.endDate !== expectedEnd) {
    throw new AppError(400, 'El rango de fechas debe iniciar en lunes y terminar en viernes.');
  }

  if (isEditLocked(cleanStart)) {
    throw new AppError(403, 'El tope de edición (lunes de la semana) ya venció.');
  }

  const startDb = parseDbDate(cleanStart);
  const endDb = parseDbDate(expectedEnd);

  return prisma.$transaction(async (tx) => {
    const teacherSlots = await tx.scheduleBlock.findMany({
      where: { teacherId: teacher.id },
    });

    const slotMap = new Map(teacherSlots.map((slot) => [`${slot.dayOfWeek}-${slot.blockNumber}`, slot]));
    const allowedGroupIds = new Set(teacherSlots.map((slot) => slot.groupId));
    const occupied = new Set();

    for (const cell of payload.cells) {
      if (cell.date < cleanStart || cell.date > expectedEnd) {
        throw new AppError(400, 'Una celda tiene una fecha fuera del período.');
      }

      const dayOfWeek = getDayOfWeekFromDate(cell.date);
      if (dayOfWeek > 5) {
        throw new AppError(400, 'Las celdas solo pueden ubicarse de lunes a viernes.');
      }

      const slot = slotMap.get(`${dayOfWeek}-${cell.blockNumber}`);
      if (!slot || slot.groupId !== cell.groupId || slot.subjectId !== cell.subjectId) {
        throw new AppError(403, 'Solo puedes registrar actividades en tus bloques, grupos y asignaturas asignadas.');
      }

      if (cell.blockSpan === 2) {
        if (cell.blockNumber >= BLOCK_COUNT || cell.blockNumber === RECESS_AFTER_BLOCK) {
          throw new AppError(400, 'Un bloque doble no puede cruzar el recreo ni superar el último bloque.');
        }
        const nextSlot = slotMap.get(`${dayOfWeek}-${cell.blockNumber + 1}`);
        if (!nextSlot || nextSlot.groupId !== cell.groupId || nextSlot.subjectId !== cell.subjectId) {
          throw new AppError(400, 'Para abarcar 2 bloques seguidos ambos deben ser del mismo grupo y asignatura.');
        }
      }

      for (let offset = 0; offset < cell.blockSpan; offset += 1) {
        const key = `${cell.date}-${cell.blockNumber + offset}`;
        if (occupied.has(key)) {
          throw new AppError(400, 'Hay bloques traslapados en el mismo día.');
        }
        occupied.add(key);
      }
    }

    for (const item of payload.notes) {
      if (!allowedGroupIds.has(item.groupId)) {
        throw new AppError(403, 'No tienes permiso para guardar notas en uno de los grupos seleccionados.');
      }
    }

    const existing = await tx.agenda.findUnique({
      where: {
        teacherId_startDate_endDate: {
          teacherId: teacher.id,
          startDate: startDb,
          endDate: endDb,
        },
      },
    });

    // Prevent overlapping WEEKLY/BIWEEKLY agendas for the same teacher
    const overlapping = await tx.agenda.findFirst({
      where: {
        teacherId: teacher.id,
        ...(existing ? { id: { not: existing.id } } : {}),
        startDate: { lte: endDb },
        endDate: { gte: startDb },
      },
    });
    if (overlapping) {
      throw new AppError(409, 'Ya existe otra agenda que se solapa con este rango de fechas.');
    }

    if (existing && payload.updatedAt && existing.updatedAt.toISOString() !== new Date(payload.updatedAt).toISOString()) {
      throw new AppError(409, 'Otro usuario modificó esta agenda. Recarga antes de guardar.');
    }

    const wasPublished = existing?.isPublished ?? false;
    const shouldNotify = payload.isPublished && !existing?.notifiedAt;
    const now = new Date();

    const agenda = existing
      ? await tx.agenda.update({
          where: { id: existing.id },
          data: {
            period: payload.period,
            isPublished: payload.isPublished,
            ...(shouldNotify ? { notifiedAt: now } : {}),
          },
        })
      : await tx.agenda.create({
          data: {
            teacherId: teacher.id,
            period: payload.period,
            startDate: startDb,
            endDate: endDb,
            isPublished: payload.isPublished,
            ...(shouldNotify ? { notifiedAt: now } : {}),
          },
        });

    await tx.agendaCell.deleteMany({ where: { agendaId: agenda.id } });
    if (payload.cells.length > 0) {
      await tx.agendaCell.createMany({
        data: payload.cells.map((cell) => ({
          agendaId: agenda.id,
          groupId: cell.groupId,
          subjectId: cell.subjectId,
          date: parseDbDate(cell.date),
          blockNumber: cell.blockNumber,
          blockSpan: cell.blockSpan,
          activityType: cell.activityType,
          description: cell.description,
        })),
      });
    }

    const cleanNotes = payload.notes.filter((row) => row.note.trim().length > 0);
    await tx.agendaGroupNote.deleteMany({ where: { agendaId: agenda.id } });
    if (cleanNotes.length > 0) {
      await tx.agendaGroupNote.createMany({
        data: cleanNotes.map((row) => ({
          agendaId: agenda.id,
          groupId: row.groupId,
          note: row.note.trim(),
        })),
      });
    }

    if (shouldNotify) {
      const targetGroupIds = [
        ...new Set([
          ...payload.cells.map((c) => c.groupId),
          ...cleanNotes.map((n) => n.groupId),
        ]),
      ];

      if (targetGroupIds.length > 0) {
        const studentLinks = await tx.studentGroup.findMany({
          where: {
            groupId: { in: targetGroupIds },
            student: { isActive: true },
          },
          select: { studentId: true },
        });
        const recipientIds = [...new Set(studentLinks.map((r) => r.studentId))];

        if (recipientIds.length > 0) {
          await tx.notification.createMany({
            data: recipientIds.map((userId) => ({
              userId,
              type: 'AGENDA',
              referenceId: agenda.id,
              title: `Nueva agenda ${PERIOD_LABELS[agenda.period]}`,
              message: `${teacher.firstName} ${teacher.lastName} publicó la agenda del ${cleanStart} al ${expectedEnd}.`,
            })),
          });
        }
      }
    }

    await logAction(tx, {
      userId: teacher.id,
      action: existing ? 'EDIT' : 'CREATE',
      tableName: 'agendas',
      recordId: agenda.id,
      description: `Agenda ${PERIOD_LABELS[agenda.period]} del ${cleanStart} al ${expectedEnd}`,
    });

    if (payload.isPublished !== wasPublished) {
      await logAction(tx, {
        userId: teacher.id,
        action: payload.isPublished ? 'PUBLISH' : 'UNPUBLISH',
        tableName: 'agendas',
        recordId: agenda.id,
        description: `${payload.isPublished ? 'Publicó' : 'Retiró'} agenda del ${cleanStart} al ${expectedEnd}`,
      });
    }

    return {
      ok: true,
      agenda: {
        id: agenda.id,
        period: agenda.period,
        startDate: cleanStart,
        endDate: expectedEnd,
        isPublished: agenda.isPublished,
        isLocked: false,
        editDeadline: cleanStart,
        updatedAt: agenda.updatedAt,
      },
    };
  });
}

async function getStudentWeek(studentId, { startDate }) {
  const cleanStart = getWeekStart(startDate || getTodayString());
  const cleanEnd = addDays(cleanStart, 4);
  const startDb = parseDbDate(cleanStart);
  const endDb = parseDbDate(cleanEnd);

  const studentGroups = await prisma.studentGroup.findMany({
    where: { studentId },
    include: { group: { select: { id: true, name: true } } },
  });
  const groupIds = studentGroups.map((r) => r.groupId);
  const groupNames = studentGroups.map((r) => r.group.name);

  if (groupIds.length === 0) {
    return {
      startDate: cleanStart,
      endDate: cleanEnd,
      prevStartDate: addDays(cleanStart, -7),
      nextStartDate: addDays(cleanStart, 7),
      groupNames: [],
      hasAnyAgendas: false,
      hasPublishedWeek: false,
      cells: [],
      notes: [],
    };
  }

  const [inRangeAgendas, anyPublishedCount, studentScheduleSlots] = await Promise.all([
    prisma.agenda.findMany({
      where: {
        isPublished: true,
        startDate: { lte: endDb },
        endDate: { gte: startDb },
      },
      include: {
        teacher: { select: { id: true, firstName: true, lastName: true } },
        cells: {
          where: {
            groupId: { in: groupIds },
            date: { gte: startDb, lte: endDb },
          },
          include: { subject: { select: { name: true } } },
        },
        notes: {
          where: { groupId: { in: groupIds } },
        },
      },
    }),
    prisma.agenda.count({
      where: {
        isPublished: true,
        OR: [
          { cells: { some: { groupId: { in: groupIds } } } },
          { notes: { some: { groupId: { in: groupIds } } } },
        ],
      },
    }),
    prisma.scheduleBlock.findMany({
      where: { groupId: { in: groupIds } },
      include: {
        teacher: { select: { id: true, firstName: true, lastName: true } },
        subject: { select: { id: true, name: true } },
      },
    }),
  ]);

  const weekCells = [];
  const coveredKeys = new Set();

  for (const agenda of inRangeAgendas) {
    const teacherName = `${agenda.teacher.firstName} ${agenda.teacher.lastName}`;
    for (const cell of agenda.cells) {
      const dateStr = formatDbDate(cell.date);
      for (let offset = 0; offset < cell.blockSpan; offset += 1) {
        coveredKeys.add(`${dateStr}-${cell.blockNumber + offset}`);
      }
      weekCells.push({
        id: cell.id,
        date: dateStr,
        blockNumber: cell.blockNumber,
        blockSpan: cell.blockSpan,
        subjectName: cell.subject.name,
        teacherName,
        activityType: cell.activityType,
        description: cell.description,
        hasTask: true,
      });
    }
  }

  // Base schedule blocks of teachers who published this week without a specific task -> "Sin tarea"
  const publishedTeacherIds = new Set(inRangeAgendas.map((a) => a.teacherId));
  if (publishedTeacherIds.size > 0) {
    for (let dayOffset = 0; dayOffset < 5; dayOffset += 1) {
      const dateStr = addDays(cleanStart, dayOffset);
      const dayOfWeek = dayOffset + 1;
      for (const slot of studentScheduleSlots) {
        if (slot.dayOfWeek !== dayOfWeek || !publishedTeacherIds.has(slot.teacherId)) continue;
        const key = `${dateStr}-${slot.blockNumber}`;
        if (coveredKeys.has(key)) continue;

        weekCells.push({
          key: `base-${key}-${slot.subjectId}`,
          date: dateStr,
          blockNumber: slot.blockNumber,
          blockSpan: 1,
          subjectName: slot.subject.name,
          teacherName: `${slot.teacher.firstName} ${slot.teacher.lastName}`,
          activityType: 'OTHER',
          description: '',
          hasTask: false,
        });
      }
    }
  }

  const notes = [];
  for (const agenda of inRangeAgendas) {
    const teacherName = `${agenda.teacher.firstName} ${agenda.teacher.lastName}`;
    for (const row of agenda.notes) {
      if (row.note.trim()) {
        notes.push({
          id: `${agenda.id}-${row.groupId}`,
          teacherName,
          note: row.note,
        });
      }
    }
  }

  return {
    startDate: cleanStart,
    endDate: cleanEnd,
    prevStartDate: addDays(cleanStart, -7),
    nextStartDate: addDays(cleanStart, 7),
    groupNames,
    hasAnyAgendas: anyPublishedCount > 0,
    hasPublishedWeek: inRangeAgendas.length > 0 && (weekCells.length > 0 || notes.length > 0),
    cells: weekCells,
    notes,
  };
}

module.exports = {
  getTeacherAgendasOverview,
  getTeacherWeek,
  saveTeacherWeek,
  getStudentWeek,
};
