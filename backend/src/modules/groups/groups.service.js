const prisma = require('../../config/prisma');
const AppError = require('../../utils/appError');
const { logAction } = require('../../utils/audit');

function formatGroup(group) {
  const teacherNames = group.teachers.map((row) => `${row.teacher.firstName} ${row.teacher.lastName}`);
  const studentCount = group.students.filter((row) => row.student.isActive).length;
  const counts = group._count;
  const isInUse =
    counts.teachers + counts.students + counts.scheduleBlocks + counts.agendaCells + counts.agendaNotes > 0;

  return {
    id: group.id,
    grade: group.grade,
    section: group.section,
    name: group.name,
    isActive: group.isActive,
    studentCount,
    teacherNames,
    isInUse,
  };
}

const GROUP_INCLUDE = {
  teachers: {
    include: {
      teacher: { select: { firstName: true, lastName: true } },
    },
  },
  students: {
    include: {
      student: { select: { isActive: true } },
    },
  },
  _count: {
    select: {
      teachers: true,
      students: true,
      scheduleBlocks: true,
      agendaCells: true,
      agendaNotes: true,
    },
  },
};

async function listGroups({ page, limit, search, isActive, all }) {
  const where = {
    ...(isActive !== undefined ? { isActive: isActive === 'true' } : {}),
    ...(search
      ? {
          OR: [
            { name: { contains: search, mode: 'insensitive' } },
            { grade: { contains: search, mode: 'insensitive' } },
            { section: { contains: search, mode: 'insensitive' } },
          ],
        }
      : {}),
  };

  const fetchAll = all === 'true';
  const [rows, total] = await Promise.all([
    prisma.group.findMany({
      where,
      include: GROUP_INCLUDE,
      orderBy: [{ grade: 'asc' }, { section: 'asc' }],
      ...(fetchAll ? {} : { skip: (page - 1) * limit, take: limit }),
    }),
    prisma.group.count({ where }),
  ]);

  return {
    rows: rows.map(formatGroup),
    total,
    page: fetchAll ? 1 : page,
    limit: fetchAll ? total || 1 : limit,
  };
}

async function createGroup(actorId, { grade, section, name, isActive }) {
  const resolvedName = name || `${grade}°${section}`;

  const duplicate = await prisma.group.findFirst({
    where: {
      OR: [
        { grade, section },
        { name: { equals: resolvedName, mode: 'insensitive' } },
      ],
    },
  });
  if (duplicate) {
    throw new AppError(409, 'Ya existe un grupo con ese grado/sección o nombre.');
  }

  return prisma.$transaction(async (tx) => {
    const group = await tx.group.create({
      data: { grade, section, name: resolvedName, isActive },
      include: GROUP_INCLUDE,
    });
    await logAction(tx, {
      userId: actorId,
      action: 'CREATE',
      tableName: 'grupos',
      recordId: group.id,
      description: `Creó grupo ${group.name}`,
    });
    return formatGroup(group);
  });
}

async function updateGroup(actorId, groupId, { grade, section, name, isActive }) {
  const resolvedName = name || `${grade}°${section}`;

  const existing = await prisma.group.findUnique({ where: { id: groupId } });
  if (!existing) throw new AppError(404, 'No se encontró el grupo.');

  const duplicate = await prisma.group.findFirst({
    where: {
      id: { not: groupId },
      OR: [
        { grade, section },
        { name: { equals: resolvedName, mode: 'insensitive' } },
      ],
    },
  });
  if (duplicate) {
    throw new AppError(409, 'Ya existe otro grupo con ese grado/sección o nombre.');
  }

  return prisma.$transaction(async (tx) => {
    const group = await tx.group.update({
      where: { id: groupId },
      data: { grade, section, name: resolvedName, isActive },
      include: GROUP_INCLUDE,
    });
    await logAction(tx, {
      userId: actorId,
      action: 'EDIT',
      tableName: 'grupos',
      recordId: group.id,
      description: `Editó grupo ${group.name}`,
    });
    return formatGroup(group);
  });
}

async function setGroupStatus(actorId, groupId, isActive) {
  const existing = await prisma.group.findUnique({ where: { id: groupId } });
  if (!existing) throw new AppError(404, 'No se encontró el grupo.');
  if (existing.isActive === isActive) {
    const full = await prisma.group.findUnique({ where: { id: groupId }, include: GROUP_INCLUDE });
    return formatGroup(full);
  }

  return prisma.$transaction(async (tx) => {
    const group = await tx.group.update({
      where: { id: groupId },
      data: { isActive },
      include: GROUP_INCLUDE,
    });
    await logAction(tx, {
      userId: actorId,
      action: isActive ? 'ACTIVATE' : 'DEACTIVATE',
      tableName: 'grupos',
      recordId: group.id,
      description: `${isActive ? 'Activó' : 'Desactivó'} grupo ${group.name}`,
    });
    return formatGroup(group);
  });
}

async function deleteGroup(actorId, groupId) {
  const existing = await prisma.group.findUnique({
    where: { id: groupId },
    include: {
      _count: GROUP_INCLUDE._count,
    },
  });
  if (!existing) throw new AppError(404, 'No se encontró el grupo.');

  const c = existing._count;
  const inUse = c.teachers + c.students + c.scheduleBlocks + c.agendaCells + c.agendaNotes > 0;
  if (inUse) {
    throw new AppError(400, 'El grupo tiene docentes, estudiantes, horarios o agendas asociados. Desactívalo en su lugar.');
  }

  await prisma.$transaction(async (tx) => {
    await tx.group.delete({ where: { id: groupId } });
    await logAction(tx, {
      userId: actorId,
      action: 'DELETE',
      tableName: 'grupos',
      recordId: groupId,
      description: `Eliminó grupo ${existing.name}`,
    });
  });

  return { ok: true };
}

module.exports = {
  listGroups,
  createGroup,
  updateGroup,
  setGroupStatus,
  deleteGroup,
};
