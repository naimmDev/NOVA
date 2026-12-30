import { db, commit,nextId } from './mockDb';

// Does not commit: the caller commits once after all its changes.
export function createNotifications(userIds, tipo, titulo, mensaje) {
  const createdAt = new Date().toISOString();
  userIds.forEach((usuarioId) => {
    const id = nextId('notificaciones');
    db.notificaciones.push({ id, usuarioId, tipo, titulo, mensaje, leida: false, createdAt });
  });
}

export const getNotificationsForUser = async (userId) =>
  db.notificaciones
    .filter((notification) => notification.usuarioId === userId)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

export const getUnreadNotificationCount = async (userId) =>
  db.notificaciones.filter((notification) => notification.usuarioId === userId && !notification.leida).length;

export async function markNotificationRead(notificationId, userId) {
  const notification = db.notificaciones.find((row) => row.id === notificationId && row.usuarioId === userId);
  if (!notification || notification.leida) return;
  notification.leida = true;
  commit();
}

export async function markAllNotificationsRead(userId) {
  let changed = false;
  db.notificaciones.forEach((notification) => {
    if (notification.usuarioId === userId && !notification.leida) {
      notification.leida = true;
      changed = true;
    }
  });
  if (changed) commit();
}