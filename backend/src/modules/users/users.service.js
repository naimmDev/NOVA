const crypto = require('crypto');
const bcrypt = require('bcrypt');
const prisma = require('../../config/prisma');
const AppError = require('../../utils/appError');
const { logAction } = require('../../utils/audit');
const { BCRYPT_ROUNDS } = require('../auth/auth.service');

const MANAGED_ROLES = {
  ADMIN: ['TEACHER', 'STUDENT'],
  SUPERADMIN: ['ADMIN'],
};

const CODE_PREFIXES = {
  ADMIN: 'ADM',
  TEACHER: 'DOC',
  STUDENT: 'EST',
};

const TEMP_PASSWORD_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789';

function generateTemporaryPassword(length = 10) {
  const bytes = crypto.randomBytes(length);
  let out = '';
  for (let i = 0; i < length; i += 1) {
    out += TEMP_PASSWORD_CHARS[bytes[i] % TEMP_PASSWORD_CHARS.length];
  }
  return out;
}

function canManageRole(actor, role) {
  return (MANAGED_ROLES[actor.role] ?? []).includes(role);
}

function canToggleUser(actor, target) {
  if (actor.id === target.id) return false;
  if (actor.role === 'SUPERADMIN') return target.role !== 'SUPERADMIN';
  return canManageRole(actor, target.role);
}

const USER_LIST_INCLUDE = {
  teacherGroups: {
    include: { group: { select: { id: true, name: true, grade: true, section: true, isActive: true } } },
  },
  studentGroups: {
    include: { group: { select: { id: true, name: true, grade: true, section: true, isActive: true } } },
  },
  teacherSubjects: {
    include: { subject: { select: { id: true, name: true, isActive: true } } },
  },
};

function formatUser(user) {
  const groups =
    user.role === 'TEACHER'
      ? user.teacherGroups.map((row) => row.group)
      : user.role === 'STUDENT'
        ? user.studentGroups.map((row) => row.group)
        : [];

  const subjects = user.role === 'TEACHER' ? user.teacherSubjects.map((row) => row.subject) : [];

  return {
    id: user.id,
    code: user.code,
    nationalId: user.nationalId,
    firstName: user.firstName,
    lastName: user.lastName,
    email: user.email,
    role: user.role,
    isActive: user.isActive,
    mustChangePassword: user.mustChangePassword,
    groups,
    subjects,
    updatedAt: user.updatedAt,
  };
}

async function generateNextCode(tx, role) {
  const prefix = CODE_PREFIXES[role];
  const existing = await tx.user.findMany({
    where: { code: { startsWith: `${prefix}-` } },
    select: { code: true },
  });

  let maxNum = 0;
  for (const row of existing) {
    const num = parseInt(row.code.split('-')[1], 10);
    if (!Number.isNaN(num) && num > maxNum) maxNum = num;
  }

  return `${prefix}-${String(maxNum + 1).padStart(3, '0')}`;
}

async function validateAssignments(tx, role, groupIds, subjectIds, keptGroupIds = [], keptSubjectIds = []) {
  const uniqueGroups = [...new Set(groupIds)];
  const uniqueSubjects = [...new Set(subjectIds)];

  if (role === 'ADMIN') {
    return { groupIds: [], subjectIds: [] };
  }

  if (uniqueGroups.length > 0) {
    const groups = await tx.group.findMany({
      where: { id: { in: uniqueGroups } },
      select: { id: true, isActive: true },
    });
    if (groups.length !== uniqueGroups.length) {
      throw new AppError(400, 'Uno o más grupos seleccionados no existen.');
    }
    const invalidGroup = groups.find((g) => !g.isActive && !keptGroupIds.includes(g.id));
    if (invalidGroup) {
      throw new AppError(400, 'No puedes asignar un grupo inactivo.');
    }
  }

  if (role === 'TEACHER' && uniqueSubjects.length > 0) {
    const subjects = await tx.subject.findMany({
      where: { id: { in: uniqueSubjects } },
      select: { id: true, isActive: true },
    });
    if (subjects.length !== uniqueSubjects.length) {
      throw new AppError(400, 'Una o más asignaturas seleccionadas no existen.');
    }
    const invalidSubject = subjects.find((s) => !s.isActive && !keptSubjectIds.includes(s.id));
    if (invalidSubject) {
      throw new AppError(400, 'No puedes asignar una asignatura inactiva.');
    }
  }

  return {
    groupIds: uniqueGroups,
    subjectIds: role === 'TEACHER' ? uniqueSubjects : [],
  };
}

async function listUsers({ page, limit, search, role, isActive, groupId }) {
  const where = {
    ...(role ? { role } : {}),
    ...(isActive !== undefined ? { isActive: isActive === 'true' } : {}),
    ...(groupId
      ? {
          OR: [
            { teacherGroups: { some: { groupId } } },
            { studentGroups: { some: { groupId } } },
          ],
        }
      : {}),
    ...(search
      ? {
          OR: [
            { firstName: { contains: search, mode: 'insensitive' } },
            { lastName: { contains: search, mode: 'insensitive' } },
            { email: { contains: search, mode: 'insensitive' } },
            { code: { contains: search, mode: 'insensitive' } },
            { nationalId: { contains: search, mode: 'insensitive' } },
          ],
        }
      : {}),
  };

  const [rows, total] = await Promise.all([
    prisma.user.findMany({
      where,
      include: USER_LIST_INCLUDE,
      orderBy: [{ lastName: 'asc' }, { firstName: 'asc' }],
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.user.count({ where }),
  ]);

  return {
    rows: rows.map(formatUser),
    total,
    page,
    limit,
  };
}

async function createUser(actor, payload) {
  if (!canManageRole(actor, payload.role)) {
    throw new AppError(403, 'No tienes permiso para crear cuentas con ese rol.');
  }

  const rawPassword = payload.password || generateTemporaryPassword();
  const passwordHash = await bcrypt.hash(rawPassword, BCRYPT_ROUNDS);

  const created = await prisma.$transaction(async (tx) => {
    const duplicateEmail = await tx.user.findUnique({ where: { email: payload.email } });
    if (duplicateEmail) {
      throw new AppError(409, 'Ya existe un usuario con ese correo.');
    }

    if (payload.nationalId) {
      const duplicateNationalId = await tx.user.findUnique({ where: { nationalId: payload.nationalId } });
      if (duplicateNationalId) {
        throw new AppError(409, 'Ya existe un usuario con esa cédula.');
      }
    }

    const { groupIds, subjectIds } = await validateAssignments(
      tx,
      payload.role,
      payload.groupIds,
      payload.subjectIds,
    );

    const code = await generateNextCode(tx, payload.role);
    const user = await tx.user.create({
      data: {
        code,
        nationalId: payload.nationalId,
        firstName: payload.firstName,
        lastName: payload.lastName,
        email: payload.email,
        passwordHash,
        role: payload.role,
        isActive: payload.isActive,
        mustChangePassword: payload.role !== 'STUDENT',
        ...(payload.role === 'TEACHER' && groupIds.length
          ? { teacherGroups: { createMany: { data: groupIds.map((groupId) => ({ groupId })) } } }
          : {}),
        ...(payload.role === 'TEACHER' && subjectIds.length
          ? { teacherSubjects: { createMany: { data: subjectIds.map((subjectId) => ({ subjectId })) } } }
          : {}),
        ...(payload.role === 'STUDENT' && groupIds.length
          ? { studentGroups: { createMany: { data: groupIds.map((groupId) => ({ groupId })) } } }
          : {}),
      },
      include: USER_LIST_INCLUDE,
    });

    await logAction(tx, {
      userId: actor.id,
      action: 'CREATE',
      tableName: 'usuarios',
      recordId: user.id,
      description: `Creó usuario ${user.code} (${user.role})`,
    });

    return formatUser(user);
  });

  return {
    user: created,
    ...(!payload.password ? { temporaryPassword: rawPassword } : {}),
  };
}

async function updateUser(actor, targetId, payload) {
  const passwordHash = payload.password ? await bcrypt.hash(payload.password, BCRYPT_ROUNDS) : null;

  return prisma.$transaction(async (tx) => {
    const existing = await tx.user.findUnique({
      where: { id: targetId },
      include: {
        teacherGroups: { select: { groupId: true } },
        studentGroups: { select: { groupId: true } },
        teacherSubjects: { select: { subjectId: true } },
      },
    });
    if (!existing) throw new AppError(404, 'No se encontró el usuario.');

    if (!canManageRole(actor, existing.role)) {
      throw new AppError(403, 'No tienes permiso para editar esta cuenta.');
    }

    if (existing.updatedAt.toISOString() !== new Date(payload.updatedAt).toISOString()) {
      throw new AppError(409, 'Este usuario fue modificado por otro administrador. Recarga antes de guardar.');
    }

    const duplicateEmail = await tx.user.findFirst({
      where: { email: payload.email, id: { not: targetId } },
    });
    if (duplicateEmail) {
      throw new AppError(409, 'Ya existe otro usuario con ese correo.');
    }

    if (payload.nationalId) {
      const duplicateNationalId = await tx.user.findFirst({
        where: { nationalId: payload.nationalId, id: { not: targetId } },
      });
      if (duplicateNationalId) {
        throw new AppError(409, 'Ya existe otro usuario con esa cédula.');
      }
    }

    const keptGroupIds =
      existing.role === 'TEACHER'
        ? existing.teacherGroups.map((r) => r.groupId)
        : existing.role === 'STUDENT'
          ? existing.studentGroups.map((r) => r.groupId)
          : [];
    const keptSubjectIds = existing.role === 'TEACHER' ? existing.teacherSubjects.map((r) => r.subjectId) : [];

    const { groupIds, subjectIds } = await validateAssignments(
      tx,
      existing.role,
      payload.groupIds,
      payload.subjectIds,
      keptGroupIds,
      keptSubjectIds,
    );

    if (existing.role === 'TEACHER') {
      await tx.teacherGroup.deleteMany({ where: { teacherId: targetId } });
      await tx.teacherSubject.deleteMany({ where: { teacherId: targetId } });
      if (groupIds.length) {
        await tx.teacherGroup.createMany({ data: groupIds.map((groupId) => ({ teacherId: targetId, groupId })) });
      }
      if (subjectIds.length) {
        await tx.teacherSubject.createMany({ data: subjectIds.map((subjectId) => ({ teacherId: targetId, subjectId })) });
      }
    } else if (existing.role === 'STUDENT') {
      await tx.studentGroup.deleteMany({ where: { studentId: targetId } });
      if (groupIds.length) {
        await tx.studentGroup.createMany({ data: groupIds.map((groupId) => ({ studentId: targetId, groupId })) });
      }
    }

    const updated = await tx.user.update({
      where: { id: targetId },
      data: {
        nationalId: payload.nationalId,
        firstName: payload.firstName,
        lastName: payload.lastName,
        email: payload.email,
        isActive: payload.isActive,
        ...(passwordHash
          ? { passwordHash, mustChangePassword: existing.role !== 'STUDENT' }
          : {}),
      },
      include: USER_LIST_INCLUDE,
    });

    await logAction(tx, {
      userId: actor.id,
      action: 'EDIT',
      tableName: 'usuarios',
      recordId: updated.id,
      description: `Editó usuario ${updated.code}`,
    });

    return formatUser(updated);
  });
}

async function setUserStatus(actor, targetId, { isActive, updatedAt }) {
  return prisma.$transaction(async (tx) => {
    const existing = await tx.user.findUnique({ where: { id: targetId } });
    if (!existing) throw new AppError(404, 'No se encontró el usuario.');

    if (!canToggleUser(actor, existing)) {
      throw new AppError(403, 'No tienes permiso para cambiar el estado de esta cuenta.');
    }

    if (existing.updatedAt.toISOString() !== new Date(updatedAt).toISOString()) {
      throw new AppError(409, 'Este usuario fue modificado por otro administrador. Recarga antes de guardar.');
    }

    if (existing.isActive === isActive) {
      const full = await tx.user.findUnique({ where: { id: targetId }, include: USER_LIST_INCLUDE });
      return formatUser(full);
    }

    const updated = await tx.user.update({
      where: { id: targetId },
      data: { isActive },
      include: USER_LIST_INCLUDE,
    });

    await logAction(tx, {
      userId: actor.id,
      action: isActive ? 'ACTIVATE' : 'DEACTIVATE',
      tableName: 'usuarios',
      recordId: updated.id,
      description: `${isActive ? 'Activó' : 'Desactivó'} usuario ${updated.code}`,
    });

    return formatUser(updated);
  });
}

async function resetUserPassword(actor, targetId, newPassword) {
  const existing = await prisma.user.findUnique({ where: { id: targetId } });
  if (!existing) throw new AppError(404, 'No se encontró el usuario.');

  if (!canManageRole(actor, existing.role)) {
    throw new AppError(403, 'No tienes permiso para restablecer la contraseña de esta cuenta.');
  }

  const temporaryPassword = newPassword || generateTemporaryPassword();
  const passwordHash = await bcrypt.hash(temporaryPassword, BCRYPT_ROUNDS);

  await prisma.$transaction(async (tx) => {
    await tx.user.update({
      where: { id: targetId },
      data: {
        passwordHash,
        mustChangePassword: existing.role !== 'STUDENT',
      },
    });
    await logAction(tx, {
      userId: actor.id,
      action: 'RESET_PASSWORD',
      tableName: 'usuarios',
      recordId: targetId,
      description: `Restableció contraseña de ${existing.code}`,
    });
  });

  return { ok: true, temporaryPassword };
}

module.exports = {
  listUsers,
  createUser,
  updateUser,
  setUserStatus,
  resetUserPassword,
};
