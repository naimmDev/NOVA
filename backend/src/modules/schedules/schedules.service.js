const prisma = require('../../config/prisma');
const AppError = require('../../utils/appError');
const { logAction } = require('../../utils/audit');

const DAY_NAMES = {
  1: 'Lunes',
  2: 'Martes',
  3: 'Miércoles',
  4: 'Jueves',
  5: 'Viernes',
};

const BLOCK_INCLUDE = {
  group: { select: { id: true, name: true, grade: true, section: true } },
  subject: { select: { id: true, name: true } },
};

async function getTeacherSchedule(actor, teacherId) {
  if (actor.role === 'TEACHER' && actor.id !== teacherId) {
    throw new AppError(403, 'Solo puedes consultar tu propio horario base.');
  }

  const teacher = await prisma.user.findUnique({
    where: { id: teacherId },
    select: {
      id: true,
      firstName: true,
      lastName: true,
      role: true,
      teacherGroups: { select: { groupId: true } },
    },
  });

  if (!teacher || teacher.role !== 'TEACHER') {
    throw new AppError(404, 'No se encontró el docente.');
  }

  const blocks = await prisma.scheduleBlock.findMany({
    where: { teacherId },
    include: BLOCK_INCLUDE,
    orderBy: [{ dayOfWeek: 'asc' }, { blockNumber: 'asc' }],
  });

  let groupBusy = [];
  if (actor.role === 'ADMIN') {
    const teacherGroupIds = teacher.teacherGroups.map((row) => row.groupId);
    if (teacherGroupIds.length > 0) {
      const busyRows = await prisma.scheduleBlock.findMany({
        where: {
          groupId: { in: teacherGroupIds },
          teacherId: { not: teacherId },
        },
        include: {
          teacher: { select: { id: true, firstName: true, lastName: true } },
          subject: { select: { id: true, name: true } },
        },
        orderBy: [{ dayOfWeek: 'asc' }, { blockNumber: 'asc' }],
      });
      groupBusy = busyRows.map((row) => ({
        dayOfWeek: row.dayOfWeek,
        blockNumber: row.blockNumber,
        groupId: row.groupId,
        teacher: row.teacher,
        subject: row.subject,
      }));
    }
  }

  return {
    teacher: { id: teacher.id, firstName: teacher.firstName, lastName: teacher.lastName },
    blocks: blocks.map((b) => ({
      id: b.id,
      dayOfWeek: b.dayOfWeek,
      blockNumber: b.blockNumber,
      group: b.group,
      subject: b.subject,
    })),
    ...(actor.role === 'ADMIN' ? { groupBusy } : {}),
  };
}

async function getGroupSchedule(groupId) {
  const group = await prisma.group.findUnique({
    where: { id: groupId },
    select: { id: true, name: true, grade: true, section: true },
  });
  if (!group) throw new AppError(404, 'No se encontró el grupo.');

  const blocks = await prisma.scheduleBlock.findMany({
    where: { groupId },
    include: {
      teacher: { select: { id: true, firstName: true, lastName: true } },
      subject: { select: { id: true, name: true } },
    },
    orderBy: [{ dayOfWeek: 'asc' }, { blockNumber: 'asc' }],
  });

  return {
    group,
    blocks: blocks.map((b) => ({
      id: b.id,
      dayOfWeek: b.dayOfWeek,
      blockNumber: b.blockNumber,
      teacher: b.teacher,
      subject: b.subject,
    })),
  };
}

async function replaceTeacherSchedule(actorId, teacherId, blocks) {
  // 1. Check for duplicate (dayOfWeek, blockNumber) within payload
  const seenSlots = new Set();
  for (const b of blocks) {
    const key = `${b.dayOfWeek}-${b.blockNumber}`;
    if (seenSlots.has(key)) {
      throw new AppError(400, `Hay bloques duplicados en ${DAY_NAMES[b.dayOfWeek]} bloque ${b.blockNumber}.`);
    }
    seenSlots.add(key);
  }

  return prisma.$transaction(async (tx) => {
    const teacher = await tx.user.findUnique({
      where: { id: teacherId },
      include: {
        teacherGroups: { include: { group: { select: { id: true, isActive: true } } } },
        teacherSubjects: { include: { subject: { select: { id: true, isActive: true } } } },
      },
    });

    if (!teacher || teacher.role !== 'TEACHER') {
      throw new AppError(404, 'No se encontró el docente.');
    }
    if (!teacher.isActive) {
      throw new AppError(400, 'No se puede asignar horario a un docente inactivo.');
    }

    const allowedGroupIds = new Set(teacher.teacherGroups.filter((r) => r.group.isActive).map((r) => r.groupId));
    const allowedSubjectIds = new Set(teacher.teacherSubjects.filter((r) => r.subject.isActive).map((r) => r.subjectId));

    for (const b of blocks) {
      if (!allowedGroupIds.has(b.groupId)) {
        throw new AppError(400, 'El docente no tiene asignado uno de los grupos seleccionados o está inactivo.');
      }
      if (!allowedSubjectIds.has(b.subjectId)) {
        throw new AppError(400, 'El docente no tiene asignada una de las asignaturas seleccionadas o está inactiva.');
      }
    }

    // 2. Check group collisions against other teachers
    if (blocks.length > 0) {
      const conflicts = await tx.scheduleBlock.findMany({
        where: {
          teacherId: { not: teacherId },
          OR: blocks.map((b) => ({
            groupId: b.groupId,
            dayOfWeek: b.dayOfWeek,
            blockNumber: b.blockNumber,
          })),
        },
        include: {
          group: { select: { name: true } },
          teacher: { select: { firstName: true, lastName: true } },
        },
      });

      if (conflicts.length > 0) {
        const c = conflicts[0];
        throw new AppError(
          409,
          `El grupo ${c.group.name} ya tiene clase el ${DAY_NAMES[c.dayOfWeek]} bloque ${c.blockNumber} con ${c.teacher.firstName} ${c.teacher.lastName}.`,
        );
      }
    }

    // 3. Replace teacher schedule blocks atomically
    await tx.scheduleBlock.deleteMany({ where: { teacherId } });
    if (blocks.length > 0) {
      await tx.scheduleBlock.createMany({
        data: blocks.map((b) => ({
          teacherId,
          groupId: b.groupId,
          subjectId: b.subjectId,
          dayOfWeek: b.dayOfWeek,
          blockNumber: b.blockNumber,
        })),
      });
    }

    await logAction(tx, {
      userId: actorId,
      action: 'UPDATE_SCHEDULE',
      tableName: 'horarios_bloques',
      recordId: teacherId,
      description: `Actualizó horario base de ${teacher.firstName} ${teacher.lastName} (${blocks.length} bloques)`,
    });

    const saved = await tx.scheduleBlock.findMany({
      where: { teacherId },
      include: BLOCK_INCLUDE,
      orderBy: [{ dayOfWeek: 'asc' }, { blockNumber: 'asc' }],
    });

    return {
      teacher: { id: teacher.id, firstName: teacher.firstName, lastName: teacher.lastName },
      blocks: saved.map((b) => ({
        id: b.id,
        dayOfWeek: b.dayOfWeek,
        blockNumber: b.blockNumber,
        group: b.group,
        subject: b.subject,
      })),
    };
  });
}

async function getMySchedule(actor) {
  if (actor.role === 'TEACHER') {
    return getTeacherSchedule(actor, actor.id);
  }

  // STUDENT: return blocks across all groups the student belongs to
  const studentGroups = await prisma.studentGroup.findMany({
    where: { studentId: actor.id },
    include: { group: { select: { id: true, name: true, grade: true, section: true } } },
  });
  const groupIds = studentGroups.map((r) => r.groupId);

  const blocks = groupIds.length
    ? await prisma.scheduleBlock.findMany({
        where: { groupId: { in: groupIds } },
        include: {
          teacher: { select: { id: true, firstName: true, lastName: true } },
          group: { select: { id: true, name: true, grade: true, section: true } },
          subject: { select: { id: true, name: true } },
        },
        orderBy: [{ dayOfWeek: 'asc' }, { blockNumber: 'asc' }],
      })
    : [];

  return {
    groups: studentGroups.map((r) => r.group),
    blocks: blocks.map((b) => ({
      id: b.id,
      dayOfWeek: b.dayOfWeek,
      blockNumber: b.blockNumber,
      group: b.group,
      subject: b.subject,
      teacher: b.teacher,
    })),
  };
}

module.exports = {
  getTeacherSchedule,
  getGroupSchedule,
  replaceTeacherSchedule,
  getMySchedule,
};
