import { loadCatalog, mutate, request } from './api';
import { db, commit, nextId } from './mockDb';

export const MIN_PASSWORD_LENGTH = 8;

const PAGE_LIMIT = 200;
const ROLE_NOUNS = {
  SUPERADMIN: 'superadministrador',
  ADMIN: 'administrador',
  TEACHER: 'docente',
  STUDENT: 'estudiante',
};

async function fetchAllUsers() {
  const users = [];
  let total = 1;
  for (let page = 1; users.length < total; page += 1) {
    const result = await request(`users?page=${page}&limit=${PAGE_LIMIT}`);
    if (result.error) throw new Error(result.error);
    if (!result.rows.length) break;
    users.push(...result.rows);
    total = result.total;
  }
  return users;
}

// TEMPORARY (until B-08): copies the real accounts into mockDb so the screens that are
// still simulated see them. Each mock user remembers its real id in `apiId`.
function mirrorUsers(apiUsers, { complete = true } = {}) {
    const before = JSON.stringify(db);
  const rows = apiUsers.map(({ id: apiId, groups, subjects, ...data }) => {
    let user = db.users.find((item) => item.apiId === apiId)
      ?? db.users.find((item) => item.email.toLowerCase() === data.email.toLowerCase());
    if (!user) {
      user = { id: nextId('users'), createdAt: data.updatedAt };
      db.users.push(user);
    }
    Object.assign(user, data, { apiId });

    const groupIds = groups.map((group) => group.id);
    const subjectIds = subjects.map((subject) => subject.id);
    db.teacherGroups = db.teacherGroups.filter((row) => row.teacherId !== user.id);
    db.teacherSubjects = db.teacherSubjects.filter((row) => row.teacherId !== user.id);
    db.studentGroups = db.studentGroups.filter((row) => row.studentId !== user.id);
    if (user.role === 'TEACHER') {
      groupIds.forEach((groupId) => db.teacherGroups.push({ teacherId: user.id, groupId }));
      subjectIds.forEach((subjectId) => db.teacherSubjects.push({ teacherId: user.id, subjectId }));
    } else if (user.role === 'STUDENT') {
      groupIds.forEach((groupId) => db.studentGroups.push({ studentId: user.id, groupId }));
    }

    return {
      ...user,
      groupIds,
      subjectIds,
      groupNames: groups.map((group) => group.name),
      subjectNames: subjects.map((subject) => subject.name),
    };
  });

  const real = new Set(rows.map((row) => row.id));
  if (complete) {
    db.users.forEach((user) => {
      if (!real.has(user.id)) user.isActive = false;
    });
  }
    if (JSON.stringify(db) !== before) commit();
  return rows;
  return rows;
}

export async function getAssignmentCatalog() {
  await Promise.all([loadCatalog('groups'), loadCatalog('subjects')]);
  return { groups: db.groups, subjects: db.subjects };
}

export async function listUsers(roles) {
  await getAssignmentCatalog();
  const rows = mirrorUsers(await fetchAllUsers());
  return rows.filter((row) => roles.includes(row.role)).sort((a, b) => a.code.localeCompare(b.code));
}

export async function listUsersPage({ role, page, limit, search }) {
  await getAssignmentCatalog();
  const params = new URLSearchParams({ page, limit, search });
  if (role) params.set('role', role);
  const result = await request(`users?${params}`);
  if (result.error) throw new Error(result.error);
  return { rows: mirrorUsers(result.rows, { complete: false }), total: result.total };
}

export function saveUser(actor, role, values, userId = null) {
  const existing = userId ? db.users.find((user) => user.id === userId) : null;
  if (userId && !existing?.apiId) return { error: 'No se encontró la cuenta.' };

  const body = {
    firstName: values.firstName.trim(),
    lastName: values.lastName.trim(),
    email: values.email.trim(),
    nationalId: values.nationalId?.trim() || null,
    password: values.password || undefined,
    groupIds: role === 'ADMIN' ? [] : values.groupIds,
    subjectIds: role === 'TEACHER' ? values.subjectIds : [],
    isActive: Boolean(values.isActive),
    ...(existing ? { updatedAt: existing.updatedAt } : { role }),
  };
  return mutate(actor, existing ? `users/${existing.apiId}` : 'users',
    { method: existing ? 'PUT' : 'POST', body },
    { action: existing ? 'EDITAR' : 'CREAR', table: 'usuarios', description: `${ROLE_NOUNS[role]}: ${body.firstName} ${body.lastName}` });
}

export function setUserActive(actor, userId, isActive) {
  const target = db.users.find((user) => user.id === userId);
  if (!target?.apiId) return { error: 'No se encontró la cuenta.' };

  return mutate(actor, `users/${target.apiId}/status`,
    { method: 'PATCH', body: { isActive, updatedAt: target.updatedAt } },
    { action: isActive ? 'ACTIVAR' : 'DESACTIVAR', table: 'usuarios', description: `${ROLE_NOUNS[target.role]}: ${target.firstName} ${target.lastName}` });
}