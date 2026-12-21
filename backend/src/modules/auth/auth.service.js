const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const env = require('../../config/env');
const prisma = require('../../config/prisma');
const AppError = require('../../utils/appError');
const { logAction } = require('../../utils/audit');
const { AUTH_USER_SELECT } = require('../../middlewares/auth');

const BCRYPT_ROUNDS = 10;
// Pre-computed dummy hash used to keep timing uniform when email does not exist (E-02)
const DUMMY_HASH = '$2b$10$CwTycUXWue0Thq9StjUM0uJ8hN9n5x6p0t3eK0Q0Q0Q0Q0Q0Q0Q0u';

function signSessionToken(user) {
  return jwt.sign({ sub: user.id, role: user.role }, env.JWT_SECRET, {
    expiresIn: env.JWT_EXPIRES_IN,
  });
}

function sanitizeUser(user) {
  const { passwordHash: _ignored, ...safeUser } = user;
  return safeUser;
}

async function getUserGroups(userId, role) {
  if (role === 'TEACHER') {
    const rows = await prisma.teacherGroup.findMany({
      where: { teacherId: userId },
      include: { group: { select: { id: true, name: true, grade: true, section: true, isActive: true } } },
    });
    return rows.map((row) => row.group);
  }
  if (role === 'STUDENT') {
    const rows = await prisma.studentGroup.findMany({
      where: { studentId: userId },
      include: { group: { select: { id: true, name: true, grade: true, section: true, isActive: true } } },
    });
    return rows.map((row) => row.group);
  }
  return [];
}

async function login({ email, password }) {
  const user = await prisma.user.findUnique({
    where: { email },
    select: { ...AUTH_USER_SELECT, passwordHash: true },
  });

  const hashToCheck = user?.passwordHash ?? DUMMY_HASH;
  const passwordMatches = await bcrypt.compare(password, hashToCheck);

  if (!user || !passwordMatches) {
    if (user) {
      await logAction(prisma, {
        userId: user.id,
        action: 'LOGIN_FAILED',
        tableName: 'usuarios',
        recordId: user.id,
        description: 'Intento de inicio de sesión con contraseña incorrecta',
      });
    }
    throw new AppError(401, 'El correo o la contraseña no coinciden. Revísalos e intenta de nuevo.');
  }

  // Only reveal inactive status after verifying the password (E-02)
  if (!user.isActive) {
    throw new AppError(403, 'Esta cuenta está inactiva. Pide a un administrador que la active.');
  }

  await logAction(prisma, {
    userId: user.id,
    action: 'LOGIN',
    tableName: 'usuarios',
    recordId: user.id,
    description: 'Inicio de sesión',
  });

  const token = signSessionToken(user);
  const groups = await getUserGroups(user.id, user.role);
  return {
    token,
    user: { ...sanitizeUser(user), groups },
  };
}

async function getCurrentUser(user) {
  const groups = await getUserGroups(user.id, user.role);
  return { ...user, groups };
}

async function changePassword(userId, { currentPassword, newPassword }) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, passwordHash: true },
  });
  if (!user) throw new AppError(404, 'Usuario no encontrado.');

  const valid = await bcrypt.compare(currentPassword, user.passwordHash);
  if (!valid) {
    throw new AppError(400, 'La contraseña actual no es correcta.');
  }

  const newHash = await bcrypt.hash(newPassword, BCRYPT_ROUNDS);
  await prisma.$transaction(async (tx) => {
    await tx.user.update({
      where: { id: userId },
      data: { passwordHash: newHash, mustChangePassword: false },
    });
    await logAction(tx, {
      userId,
      action: 'CHANGE_PASSWORD',
      tableName: 'usuarios',
      recordId: userId,
      description: 'Cambio de contraseña propio',
    });
  });

  return { ok: true };
}

async function updateProfile(userId, { firstName, lastName, updatedAt }) {
  const updated = await prisma.$transaction(async (tx) => {
    const existing = await tx.user.findUnique({
      where: { id: userId },
      select: { id: true, updatedAt: true },
    });
    if (!existing) throw new AppError(404, 'Usuario no encontrado.');
    if (existing.updatedAt.toISOString() !== new Date(updatedAt).toISOString()) {
      throw new AppError(409, 'Tu perfil fue modificado en otra sesión. Recarga antes de guardar.');
    }

    const user = await tx.user.update({
      where: { id: userId },
      data: { firstName, lastName },
      select: AUTH_USER_SELECT,
    });

    await logAction(tx, {
      userId,
      action: 'EDIT_PROFILE',
      tableName: 'usuarios',
      recordId: userId,
      description: `Actualizó perfil: ${firstName} ${lastName}`,
    });

    return user;
  });

  return updated;
}

module.exports = {
  BCRYPT_ROUNDS,
  login,
  getCurrentUser,
  changePassword,
  updateProfile,
};
