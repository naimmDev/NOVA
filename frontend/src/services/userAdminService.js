import { db, commit, nextId, logAction } from './mockDb';
import { NOT_ALLOWED, canManageRole, canToggleUser } from './permissions';
import { getFullName, EMAIL_EXAMPLE } from '../utils/formatters';
import { EMAIL_PATTERN } from '../utils/validation';

export const MIN_PASSWORD_LENGTH = 8;
const MAX_NAME_LENGTH = 60;
const CODE_PREFIXES = { ADMIN: 'ADM', TEACHER: 'DOC', STUDENT: 'EST' };
const ROLE_NOUNS = {
  SUPERADMIN: 'superadministrador',
  ADMIN: 'administrador',
  TEACHER: 'docente',
  STUDENT: 'estudiante',
};

const unique = (ids) => [...new Set(ids ?? [])];
const namesOf = (items, ids) => items.filter((item) => ids.includes(item.id)).map((item) => item.name);

// Groups and subjects live in join tables (like the Prisma schema), not inside the user.
function getAssignments(user) {
  if (user.role === 'TEACHER') {
    return {
      groupIds: db.teacherGroups.filter((row) => row.teacherId === user.id).map((row) => row.groupId),
      subjectIds: db.teacherSubjects.filter((row) => row.teacherId === user.id).map((row) => row.subjectId),
    };
  }
  if (user.role === 'STUDENT') {
    return {
      groupIds: db.studentGroups.filter((row) => row.studentId === user.id).map((row) => row.groupId),
      subjectIds: [],
    };
  }
  return { groupIds: [], subjectIds: [] };
}

function toRow(user) {
  const { groupIds, subjectIds } = getAssignments(user);
  return {
    ...user,
    groupIds,
    subjectIds,
    groupNames: namesOf(db.groups, groupIds),
    subjectNames: namesOf(db.subjects, subjectIds),
  };
}

function replaceAssignments(user, groupIds, subjectIds) {
  if (user.role === 'TEACHER') {
    db.teacherGroups = db.teacherGroups.filter((row) => row.teacherId !== user.id);
    db.teacherSubjects = db.teacherSubjects.filter((row) => row.teacherId !== user.id);
    groupIds.forEach((groupId) => db.teacherGroups.push({ teacherId: user.id, groupId }));
    subjectIds.forEach((subjectId) => db.teacherSubjects.push({ teacherId: user.id, subjectId }));
  } else if (user.role === 'STUDENT') {
    db.studentGroups = db.studentGroups.filter((row) => row.studentId !== user.id);
    groupIds.forEach((groupId) => db.studentGroups.push({ studentId: user.id, groupId }));
  }
}

function nextUserCode(prefix) {
  const numbers = db.users
    .filter((user) => user.code.startsWith(`${prefix}-`))
    .map((user) => parseInt(user.code.split('-')[1], 10) || 0);
  return `${prefix}-${String(Math.max(0, ...numbers) + 1).padStart(3, '0')}`;
}

// New links must point to active items; links that already existed may stay even if inactive.
const hasInvalidLinks = (items, ids, keptIds) =>
  ids.some((id) => {
    const item = items.find((candidate) => candidate.id === id);
    return !item || (!item.isActive && !keptIds.includes(id));
  });

function validateUser(values, existing, groupIds, subjectIds) {
  const firstName = values.firstName.trim();
  const lastName = values.lastName.trim();
  const email = values.email.trim().toLowerCase();
  const password = values.password ?? '';

  if (!firstName || !lastName) return 'Completa el nombre y el apellido.';
  if (firstName.length > MAX_NAME_LENGTH || lastName.length > MAX_NAME_LENGTH) {
    return `El nombre y el apellido admiten hasta ${MAX_NAME_LENGTH} caracteres.`;
  }
    if (!EMAIL_PATTERN.test(email)) return `Escribe un correo válido, por ejemplo ${EMAIL_EXAMPLE}.`;
  if (db.users.some((user) => user.email.toLowerCase() === email && user.id !== existing?.id)) {
    return 'Ya existe un usuario con ese correo.';
  }
  if (!existing && !password) return 'Escribe una contraseña inicial.';
  if (password && password.length < MIN_PASSWORD_LENGTH) {
    return `La contraseña debe tener al menos ${MIN_PASSWORD_LENGTH} caracteres.`;
  }
  const kept = existing ? getAssignments(existing) : { groupIds: [], subjectIds: [] };
  if (hasInvalidLinks(db.groups, groupIds, kept.groupIds) || hasInvalidLinks(db.subjects, subjectIds, kept.subjectIds)) {
    return 'Alguno de los grupos o asignaturas elegidos no está disponible.';
  }
  return '';
}

export async function listUsers(roles) {
  return db.users
    .filter((user) => roles.includes(user.role))
    .map(toRow)
    .sort((a, b) => a.code.localeCompare(b.code));
}

// Options for the "groups" and "subjects" fields of the user forms.
export async function getAssignmentCatalog() {
  return {
    groups: db.groups.map((group) => ({ ...group })),
    subjects: db.subjects.map((subject) => ({ ...subject })),
  };
}

export async function saveUser(actor, role, values, userId = null) {
  if (!canManageRole(actor, role)) return { error: NOT_ALLOWED };
  const existing = userId ? db.users.find((user) => user.id === userId && user.role === role) : null;
  if (userId && !existing) return { error: 'No se encontró la cuenta.' };

  const groupIds = role === 'ADMIN' ? [] : unique(values.groupIds);
  const subjectIds = role === 'TEACHER' ? unique(values.subjectIds) : [];
  const error = validateUser(values, existing, groupIds, subjectIds);
  if (error) return { error };

  const now = new Date().toISOString();
  const user = existing ?? {
    id: nextId('users'),
    code: nextUserCode(CODE_PREFIXES[role]),
    role,
    createdAt: now,
  };
  Object.assign(user, {
    firstName: values.firstName.trim(),
    lastName: values.lastName.trim(),
    email: values.email.trim().toLowerCase(),
    isActive: Boolean(values.isActive),
    updatedAt: now,
    nationalId: values.nationalId?.trim() || null,
  });
  // MOCK: values.password is discarded. The real API hashes it and stores passwordHash (RNF-01).
  if (!existing) db.users.push(user);
  replaceAssignments(user, groupIds, subjectIds);

  logAction(actor.id, existing ? 'EDITAR' : 'CREAR', 'usuarios', `${ROLE_NOUNS[role]}: ${getFullName(user)}`, user.id);
  commit();
  return { ok: true };
}

export async function setUserActive(actor, userId, isActive) {
  const target = db.users.find((user) => user.id === userId);
  if (!target) return { error: 'No se encontró la cuenta.' };
  if (!canToggleUser(actor, target)) return { error: NOT_ALLOWED };
  if (target.isActive === isActive) return { ok: true };

  target.isActive = isActive;
  target.updatedAt = new Date().toISOString();
  logAction(actor.id, isActive ? 'ACTIVAR' : 'DESACTIVAR', 'usuarios', `${ROLE_NOUNS[target.role]}: ${getFullName(target)}`, target.id);
  commit();
  return { ok: true };
}