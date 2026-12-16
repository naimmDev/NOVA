import { db, commit, nextId, logAction } from './mockDb';
import { createNotifications } from './notificationService';
import { getGroupIdsForUser, getGroupsForUser, getStudentsInGroups, getUserById } from './userService';
import {
  ACTIVITY_TYPES,
  BLOCK_COUNT,
  PERIOD_LABELS,
  RECESS_AFTER_BLOCK,
  WEEKDAYS,
  addDays,
  formatDate,
  getFullName,
  getTodayString,
  getWeekStart,
  toDateOnly,
} from '../utils/formatters';

const PERIOD_DAYS = { WEEKLY: 4, BIWEEKLY: 11 };

const getEndDateForPeriod = (startDate, period = 'WEEKLY') =>
  addDays(startDate, PERIOD_DAYS[period] ?? PERIOD_DAYS.WEEKLY);

const isEditLocked = (editDeadline, today = getTodayString()) => today > editDeadline;

export function getPeriodDays(startDate, period = 'WEEKLY') {
  const weeks = period === 'BIWEEKLY' ? 2 : 1;
  const days = [];
  for (let week = 0; week < weeks; week += 1) {
    WEEKDAYS.forEach((day) => {
      days.push({
        ...day,
        dayOfWeek: day.id,
        date: addDays(startDate, week * 7 + (day.id - 1)),
      });
    });
  }
  return days;
}

const getTeacherSlots = (teacherId) =>
  db.scheduleBlocks
    .filter((slot) => slot.teacherId === teacherId)
    .map((slot) => ({
      ...slot,
      group: db.grupos.find((group) => group.id === slot.groupId) ?? null,
      subject: db.asignaturas.find((subject) => subject.id === slot.subjectId) ?? null,
    }));

function validateWeekPayload(teacher, payload) {
  const { period, startDate, endDate, cells = [], notes = [] } = payload;
  if (!(period in PERIOD_LABELS)) return 'El período de la agenda no es válido.';
  const cleanStart = toDateOnly(startDate);
  const expectedEnd = getEndDateForPeriod(cleanStart, period);
  if (cleanStart !== getWeekStart(cleanStart) || toDateOnly(endDate) !== expectedEnd) {
    return 'El rango de fechas debe iniciar en lunes y terminar en viernes.';
  }
  if (isEditLocked(cleanStart)) {
    return 'El tope de edición (lunes de la semana) ya venció.';
  }

  const teacherSlots = getTeacherSlots(teacher.id);
  const slotMap = new Map(teacherSlots.map((slot) => [`${slot.dayOfWeek}-${slot.blockNumber}`, slot]));
  const occupied = new Set();

  for (const cell of cells) {
    const date = toDateOnly(cell.date);
    const blockNumber = Number(cell.blockNumber);
    const blockSpan = cell.blockSpan === 2 ? 2 : 1;
    const dayObj = new Date(`${date}T12:00:00`);
    const dayOfWeek = ((dayObj.getDay() + 6) % 7) + 1;
    const slot = slotMap.get(`${dayOfWeek}-${blockNumber}`);

    if (!slot || slot.groupId !== cell.groupId || slot.subjectId !== cell.subjectId) {
      return 'Solo puedes registrar actividades en tus bloques y asignaturas asignadas.';
    }
    if (date < cleanStart || date > expectedEnd || dayOfWeek > 5) {
      return 'Una celda tiene una fecha fuera del período.';
    }
    if (!Number.isInteger(blockNumber) || blockNumber < 1 || blockNumber > BLOCK_COUNT) {
      return 'Número de bloque inválido.';
    }
    if (!(cell.activityType in ACTIVITY_TYPES) || !String(cell.description ?? '').trim()) {
      return 'Completa la descripción y categoría de cada celda asignada.';
    }
    if (blockSpan === 2) {
      if (blockNumber >= BLOCK_COUNT || blockNumber === RECESS_AFTER_BLOCK) {
        return 'Un bloque doble no puede cruzar el recreo ni superar el último bloque.';
      }
      const nextSlot = slotMap.get(`${dayOfWeek}-${blockNumber + 1}`);
      if (!nextSlot || nextSlot.groupId !== cell.groupId || nextSlot.subjectId !== cell.subjectId) {
        return 'Para abarcar 2 bloques seguidos ambos deben ser del mismo grupo y asignatura.';
      }
    }
    for (let offset = 0; offset < blockSpan; offset += 1) {
      const key = `${date}-${blockNumber + offset}`;
      if (occupied.has(key)) return 'Hay bloques traslapados en el mismo día.';
      occupied.add(key);
    }
  }

  const allowedGroupIds = new Set(teacherSlots.map((slot) => slot.groupId));
  if (notes.some((item) => !allowedGroupIds.has(item.groupId))) {
    return 'No tienes permiso para guardar notas en uno de los grupos seleccionados.';
  }
  return '';
}

function notifyFirstPublication(agenda, teacher, cells, notes) {
  const groupIds = [...new Set([
    ...cells.map((cell) => cell.groupId),
    ...notes.filter((item) => item.note.trim()).map((item) => item.groupId),
  ])];
  const recipientIds = [...new Set(getStudentsInGroups(groupIds).map((student) => student.id))];
  if (!recipientIds.length) return;

  createNotifications(
    recipientIds,
    'AGENDA',
    `Nueva agenda ${PERIOD_LABELS[agenda.period].toLowerCase()}`,
    `${getFullName(teacher)} publicó la agenda del ${formatDate(agenda.startDate)} al ${formatDate(agenda.endDate)}.`,
  );
}

// GET /api/agendas/overview
export async function getTeacherAgendasOverview(teacherId, { page = 1, limit = 10 } = {}) {
  const all = db.agendas
    .filter((agenda) => agenda.teacherId === teacherId)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map((agenda) => ({
      id: agenda.id,
      period: agenda.period,
      startDate: agenda.startDate,
      endDate: agenda.endDate,
      isPublished: agenda.isPublished,
      isLocked: isEditLocked(agenda.startDate),
      cellsCount: db.agendaCells.filter((cell) => cell.agendaId === agenda.id).length,
      updatedAt: agenda.updatedAt,
    }));

  const start = (page - 1) * limit;
  return {
    rows: all.slice(start, start + limit),
    total: all.length,
    page,
    limit,
  };
}

// GET /api/agendas/week
export async function getTeacherWeek(teacherId, startDate = getWeekStart(), period = 'WEEKLY') {
  const cleanStart = getWeekStart(toDateOnly(startDate));
  const endDate = getEndDateForPeriod(cleanStart, period);
  const existing = db.agendas.find(
    (agenda) => agenda.teacherId === teacherId && agenda.startDate === cleanStart && agenda.endDate === endDate,
  );
  const scheduleBlocks = getTeacherSlots(teacherId);
  const cells = existing ? db.agendaCells.filter((cell) => cell.agendaId === existing.id) : [];
  const notes = existing ? db.agendaGroupNotes.filter((note) => note.agendaId === existing.id) : [];
  const groupIds = [...new Set(scheduleBlocks.map((slot) => slot.groupId))];
  const groups = db.grupos
    .filter((group) => groupIds.includes(group.id))
    .map((group) => ({ id: group.id, name: group.nombre }));

  return {
    agenda: {
      id: existing?.id ?? null,
      period: existing?.period ?? period,
      startDate: cleanStart,
      endDate,
      isPublished: existing?.isPublished ?? false,
      isLocked: isEditLocked(cleanStart),
      editDeadline: cleanStart,
      updatedAt: existing?.updatedAt ?? null,
    },
    scheduleBlocks: scheduleBlocks.map((slot) => ({
      dayOfWeek: slot.dayOfWeek,
      blockNumber: slot.blockNumber,
      group: slot.group ? { id: slot.group.id, name: slot.group.nombre } : null,
      subject: slot.subject ? { id: slot.subject.id, name: slot.subject.nombre } : null,
    })),
    cells,
    notes: notes.map((row) => ({ groupId: row.groupId, note: row.note })),
    groups,
  };
}

// PUT /api/agendas/week
export async function saveTeacherWeek(teacher, payload) {
  const error = validateWeekPayload(teacher, payload);
  if (error) return { error };

  const cleanStart = toDateOnly(payload.startDate);
  const cleanEnd = toDateOnly(payload.endDate);
  const existing = db.agendas.find(
    (agenda) => agenda.teacherId === teacher.id && agenda.startDate === cleanStart && agenda.endDate === cleanEnd,
  );

  if (existing && payload.updatedAt && existing.updatedAt !== payload.updatedAt) {
    return { error: 'Otro usuario modificó esta agenda. Recarga antes de guardar.' };
  }

  const now = new Date().toISOString();
  const wasPublished = existing?.isPublished ?? false;
  const nextPublished = Boolean(payload.isPublished);
  const agenda = existing ?? {
    id: nextId('agendas'),
    teacherId: teacher.id,
    period: payload.period,
    startDate: cleanStart,
    endDate: cleanEnd,
    isPublished: nextPublished,
    notifiedAt: null,
    createdAt: now,
    updatedAt: now,
  };

  agenda.period = payload.period;
  agenda.isPublished = nextPublished;
  agenda.updatedAt = now;
  if (!existing) db.agendas.push(agenda);

  db.agendaCells = db.agendaCells.filter((cell) => cell.agendaId !== agenda.id);
  const cleanCells = (payload.cells ?? []).map((cell) => ({
    id: nextId('agendaCells'),
    agendaId: agenda.id,
    date: toDateOnly(cell.date),
    blockNumber: Number(cell.blockNumber),
    blockSpan: cell.blockSpan === 2 ? 2 : 1,
    groupId: cell.groupId,
    subjectId: cell.subjectId,
    activityType: cell.activityType,
    description: String(cell.description).trim(),
  }));
  cleanCells.forEach((cell) => db.agendaCells.push(cell));

  db.agendaGroupNotes = db.agendaGroupNotes.filter((row) => row.agendaId !== agenda.id);
  const cleanNotes = (payload.notes ?? [])
    .map((row) => ({ agendaId: agenda.id, groupId: row.groupId, note: String(row.note ?? '').trim() }))
    .filter((row) => row.note);
  cleanNotes.forEach((row) => db.agendaGroupNotes.push(row));

  if (agenda.isPublished && !agenda.notifiedAt) {
    notifyFirstPublication(agenda, teacher, cleanCells, cleanNotes);
    agenda.notifiedAt = now;
  }

  const rangeLabel = `agenda ${PERIOD_LABELS[agenda.period].toLowerCase()} del ${formatDate(agenda.startDate)}`;
  logAction(teacher.id, existing ? 'EDITAR' : 'CREAR', 'agendas', rangeLabel, agenda.id);
  if (nextPublished !== wasPublished) {
    logAction(teacher.id, nextPublished ? 'PUBLICAR' : 'DESPUBLICAR', 'agendas', rangeLabel, agenda.id);
  }
  commit();
  return { ok: true, agenda };
}

// GET /api/agendas/student/week
export async function getStudentWeek(student, startDate = getWeekStart()) {
  const cleanStart = getWeekStart(toDateOnly(startDate));
  const cleanEnd = addDays(cleanStart, WEEKDAYS.length - 1);
  const groupIds = getGroupIdsForUser(student);
  const groupNames = getGroupsForUser(student).map((group) => group.nombre);

  const publishedAgendas = db.agendas.filter((agenda) => agenda.isPublished);
  const inRangeAgendas = publishedAgendas.filter(
    (agenda) => agenda.startDate <= cleanEnd && agenda.endDate >= cleanStart,
  );

  // Published task cells for the student's groups
  const publishedCells = inRangeAgendas.flatMap((agenda) =>
    db.agendaCells
      .filter((cell) => cell.agendaId === agenda.id && groupIds.includes(cell.groupId) && cell.date >= cleanStart && cell.date <= cleanEnd)
      .map((cell) => ({ ...cell, teacherId: agenda.teacherId })),
  );

  const publishedTeacherIds = new Set(inRangeAgendas.map((agenda) => agenda.teacherId));
  const studentScheduleSlots = db.scheduleBlocks.filter(
    (slot) => groupIds.includes(slot.groupId) && publishedTeacherIds.has(slot.teacherId),
  );

  const weekCells = [];
  const coveredKeys = new Set();

  publishedCells.forEach((cell) => {
    const subject = db.asignaturas.find((item) => item.id === cell.subjectId);
    const teacher = getUserById(cell.teacherId);
    const span = cell.blockSpan === 2 ? 2 : 1;
    for (let offset = 0; offset < span; offset += 1) {
      coveredKeys.add(`${cell.date}-${cell.blockNumber + offset}`);
    }
    weekCells.push({
      id: cell.id,
      date: cell.date,
      blockNumber: cell.blockNumber,
      blockSpan: span,
      subjectName: subject?.nombre ?? 'Asignatura',
      teacherName: getFullName(teacher),
      activityType: cell.activityType,
      description: cell.description,
      hasTask: true,
    });
  });

  // Base classes with published agenda that week but no task on that specific block -> "Sin tarea"
  if (inRangeAgendas.length > 0) {
    WEEKDAYS.forEach((day) => {
      const date = addDays(cleanStart, day.id - 1);
      studentScheduleSlots
        .filter((slot) => slot.dayOfWeek === day.id)
        .forEach((slot) => {
          const key = `${date}-${slot.blockNumber}`;
          if (coveredKeys.has(key)) return;
          const subject = db.asignaturas.find((item) => item.id === slot.subjectId);
          const teacher = getUserById(slot.teacherId);
          weekCells.push({
            key: `base-${key}-${slot.subjectId}`,
            date,
            blockNumber: slot.blockNumber,
            blockSpan: 1,
            subjectName: subject?.nombre ?? 'Asignatura',
            teacherName: getFullName(teacher),
            activityType: 'OTHER',
            description: '',
            hasTask: false,
          });
        });
    });
  }

  const weekNotes = inRangeAgendas.flatMap((agenda) =>
    db.agendaGroupNotes
      .filter((row) => row.agendaId === agenda.id && groupIds.includes(row.groupId) && row.note.trim())
      .map((row) => ({
        id: `${agenda.id}-${row.groupId}`,
        teacherName: getFullName(getUserById(agenda.teacherId)),
        note: row.note,
      })),
  );

  const hasAnyAgendas = publishedAgendas.some((agenda) =>
    db.agendaCells.some((cell) => cell.agendaId === agenda.id && groupIds.includes(cell.groupId)) ||
    db.agendaGroupNotes.some((note) => note.agendaId === agenda.id && groupIds.includes(note.groupId)),
  );

  return {
    startDate: cleanStart,
    endDate: cleanEnd,
    prevStartDate: addDays(cleanStart, -7),
    nextStartDate: addDays(cleanStart, 7),
    groupNames,
    hasAnyAgendas,
    hasPublishedWeek: inRangeAgendas.length > 0 && (weekCells.length > 0 || weekNotes.length > 0),
    cells: weekCells,
    notes: weekNotes,
  };
}

export async function getStudentCurrentAgendaSummary(student) {
  const week = await getStudentWeek(student, getWeekStart());
  const bySubject = new Map();
  week.cells
    .filter((cell) => cell.hasTask)
    .forEach((cell) => {
      const key = `${cell.subjectName}-${cell.teacherName}`;
      if (!bySubject.has(key)) {
        bySubject.set(key, {
          key,
          subjectName: cell.subjectName,
          teacherName: cell.teacherName,
          startDate: week.startDate,
          endDate: week.endDate,
          count: 0,
        });
      }
      bySubject.get(key).count += 1;
    });
  return {
    startDate: week.startDate,
    endDate: week.endDate,
    subjects: [...bySubject.values()],
  };
}