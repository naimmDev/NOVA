export const NOT_ALLOWED = 'No tienes permiso para realizar esta acción.';

// Which account roles each role can create and edit.
const MANAGED_ROLES = {
  ADMIN: ['TEACHER', 'STUDENT'],
  SUPERADMIN: ['ADMIN'],
};

export const isAdmin = (actor) => actor?.role === 'ADMIN';

// Only ADMIN accesses the base schedule (/api/schedules/*). SuperAdmin gets 403.
export const canManageSchedule = (actor) => actor?.role === 'ADMIN';

export const canManageRole = (actor, role) => (MANAGED_ROLES[actor?.role] ?? []).includes(role);

// Activating/deactivating: the SuperAdmin can do it for anyone but themselves and other SuperAdmins.
export function canToggleUser(actor, target) {
  if (!actor || actor.id === target.id) return false;
  if (actor.role === 'SUPERADMIN') return target.role !== 'SUPERADMIN';
  return canManageRole(actor, target.role);
}
