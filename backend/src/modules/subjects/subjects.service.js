const prisma = require('../../config/prisma');
const AppError = require('../../utils/appError');
const { logAction } = require('../../utils/audit');

const SUBJECT_INCLUDE = {
  teachers: {
    include: {
      teacher: { select: { firstName: true, lastName: true } },
    },
  },
  _count: {
    select: {
      teachers: true,
      scheduleBlocks: true,
      agendaCells: true,
    },
  },
};

function formatSubject(subject) {
  const teacherNames = subject.teachers.map((row) => `${row.teacher.firstName} ${row.teacher.lastName}`);
  const c = subject._count;
  const isInUse = c.teachers + c.scheduleBlocks + c.agendaCells > 0;

  return {
    id: subject.id,
    name: subject.name,
    isActive: subject.isActive,
    teacherNames,
    isInUse,
  };
}

async function listSubjects({ page, limit, search, isActive, all }) {
  const where = {
    ...(isActive !== undefined ? { isActive: isActive === 'true' } : {}),
    ...(search ? { name: { contains: search, mode: 'insensitive' } } : {}),
  };

  const fetchAll = all === 'true';
  const [rows, total] = await Promise.all([
    prisma.subject.findMany({
      where,
      include: SUBJECT_INCLUDE,
      orderBy: { name: 'asc' },
      ...(fetchAll ? {} : { skip: (page - 1) * limit, take: limit }),
    }),
    prisma.subject.count({ where }),
  ]);

  return {
    rows: rows.map(formatSubject),
    total,
    page: fetchAll ? 1 : page,
    limit: fetchAll ? total || 1 : limit,
  };
}

async function createSubject(actorId, { name, isActive }) {
  const duplicate = await prisma.subject.findFirst({
    where: { name: { equals: name, mode: 'insensitive' } },
  });
  if (duplicate) {
    throw new AppError(409, 'Ya existe una asignatura con ese nombre.');
  }

  return prisma.$transaction(async (tx) => {
    const subject = await tx.subject.create({
      data: { name, isActive },
      include: SUBJECT_INCLUDE,
    });
    await logAction(tx, {
      userId: actorId,
      action: 'CREATE',
      tableName: 'asignaturas',
      recordId: subject.id,
      description: `Creó asignatura ${subject.name}`,
    });
    return formatSubject(subject);
  });
}

async function updateSubject(actorId, subjectId, { name, isActive }) {
  const existing = await prisma.subject.findUnique({ where: { id: subjectId } });
  if (!existing) throw new AppError(404, 'No se encontró la asignatura.');

  const duplicate = await prisma.subject.findFirst({
    where: {
      id: { not: subjectId },
      name: { equals: name, mode: 'insensitive' },
    },
  });
  if (duplicate) {
    throw new AppError(409, 'Ya existe otra asignatura con ese nombre.');
  }

  return prisma.$transaction(async (tx) => {
    const subject = await tx.subject.update({
      where: { id: subjectId },
      data: { name, isActive },
      include: SUBJECT_INCLUDE,
    });
    await logAction(tx, {
      userId: actorId,
      action: 'EDIT',
      tableName: 'asignaturas',
      recordId: subject.id,
      description: `Editó asignatura ${subject.name}`,
    });
    return formatSubject(subject);
  });
}

async function setSubjectStatus(actorId, subjectId, isActive) {
  const existing = await prisma.subject.findUnique({ where: { id: subjectId } });
  if (!existing) throw new AppError(404, 'No se encontró la asignatura.');
  if (existing.isActive === isActive) {
    const full = await prisma.subject.findUnique({ where: { id: subjectId }, include: SUBJECT_INCLUDE });
    return formatSubject(full);
  }

  return prisma.$transaction(async (tx) => {
    const subject = await tx.subject.update({
      where: { id: subjectId },
      data: { isActive },
      include: SUBJECT_INCLUDE,
    });
    await logAction(tx, {
      userId: actorId,
      action: isActive ? 'ACTIVATE' : 'DEACTIVATE',
      tableName: 'asignaturas',
      recordId: subject.id,
      description: `${isActive ? 'Activó' : 'Desactivó'} asignatura ${subject.name}`,
    });
    return formatSubject(subject);
  });
}

async function deleteSubject(actorId, subjectId) {
  const existing = await prisma.subject.findUnique({
    where: { id: subjectId },
    include: { _count: SUBJECT_INCLUDE._count },
  });
  if (!existing) throw new AppError(404, 'No se encontró la asignatura.');

  const c = existing._count;
  const inUse = c.teachers + c.scheduleBlocks + c.agendaCells > 0;
  if (inUse) {
    throw new AppError(400, 'La asignatura tiene docentes, horarios o agendas asociados. Desactívala en su lugar.');
  }

  await prisma.$transaction(async (tx) => {
    await tx.subject.delete({ where: { id: subjectId } });
    await logAction(tx, {
      userId: actorId,
      action: 'DELETE',
      tableName: 'asignaturas',
      recordId: subjectId,
      description: `Eliminó asignatura ${existing.name}`,
    });
  });

  return { ok: true };
}

module.exports = {
  listSubjects,
  createSubject,
  updateSubject,
  setSubjectStatus,
  deleteSubject,
};
