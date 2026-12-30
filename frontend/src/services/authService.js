import { db, commit, nextId, logAction } from './mockDb';
import { EMAIL_EXAMPLE } from '../utils/formatters';
import { EMAIL_PATTERN } from '../utils/validation';

// Only administrative sign-ins are audited (RF-17).
const AUDITED_ROLES = ['ADMIN', 'SUPERADMIN'];
const CONNECTION_ERROR = 'No se pudo conectar con el servidor. Intenta de nuevo.';

async function request(path, { method = 'GET', body } = {}) {
  try {
    const response = await fetch(`/api/auth/${path}`, {
      method,
      credentials: 'include',
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
    const data = await response.json().catch(() => ({}));
    return response.ok ? data : { error: data.error || CONNECTION_ERROR };
  } catch {
    return { error: CONNECTION_ERROR };
  }
}

// TEMPORARY (until B-08): the other screens still use mockDb, so the real account
// is linked to the demo user with the same email.
function toMockUserId(apiUser) {
  const email = apiUser.email.toLowerCase();
  let user = db.users.find((candidate) => candidate.email.toLowerCase() === email);
  if (!user) {
    const { code, nationalId, firstName, lastName, updatedAt } = apiUser;
    user = { id: nextId('users'), code, nationalId, firstName, lastName, email, createdAt: updatedAt, updatedAt };
    db.users.push(user);
  }
  Object.assign(user, { role: apiUser.role, isActive: apiUser.isActive });
   const groups = apiUser.groups ?? [];
  groups.forEach((group) => {
    const index = db.groups.findIndex((item) => item.id === group.id);
    if (index === -1) db.groups.push(group);
    else db.groups[index] = group;
  });
  if (user.role === 'TEACHER') {
    db.teacherGroups = db.teacherGroups.filter((row) => row.teacherId !== user.id);
    groups.forEach((group) => db.teacherGroups.push({ teacherId: user.id, groupId: group.id }));
  } else if (user.role === 'STUDENT') {
    db.studentGroups = db.studentGroups.filter((row) => row.studentId !== user.id);
    groups.forEach((group) => db.studentGroups.push({ studentId: user.id, groupId: group.id }));
  }
  commit();
  return user.id;
}

export async function restoreSession() {
  const result = await request('me');
  return result.error ? result : { userId: toMockUserId(result.user) };
}

export async function login({ email, password }) {
  const normalized = String(email ?? '').trim().toLowerCase();
  if (!EMAIL_PATTERN.test(normalized)) return { error: `Escribe un correo válido, por ejemplo ${EMAIL_EXAMPLE}.` };
  if (!password) return { error: 'Escribe tu contraseña.' };

  const result = await request('login', { method: 'POST', body: { email: normalized, password } });
  if (result.error) return result;

  const userId = toMockUserId(result.user);
  if (AUDITED_ROLES.includes(result.user.role)) {
    logAction(userId, 'LOGIN', 'usuarios', 'Inicio de sesión', userId);
    commit();
  }
  return { userId };
}

export const logout = () => request('logout', { method: 'POST' });