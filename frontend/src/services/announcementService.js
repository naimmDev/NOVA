import { db, commit, nextId, logAction } from './mockDb';
import { createNotifications } from './notificationService';
import { NOT_ALLOWED, isAdmin } from './permissions';
import { getUserById } from './userService';
import { getTodayString, toDateOnly } from '../utils/formatters';

const MAX_TITLE_LENGTH = 120;
const MAX_CONTENT_LENGTH = 2000;
const ROLES_BY_AUDIENCE = { ALL: ['TEACHER', 'STUDENT'], TEACHERS: ['TEACHER'] };
const NOT_FOUND = 'No se encontró el anuncio.';

const findAnnouncement = (id) => db.announcements.find((item) => item.id === id);
const isExpired = (date) => Boolean(date) && toDateOnly(date) <= getTodayString();
const hasRead = (announcementId, userId) =>
  db.announcementReads.some((row) => row.announcementId === announcementId && row.userId === userId);

// DRAFT: not published. EXPIRED: its withdrawal date has arrived. ACTIVE: visible.
export function getAnnouncementStatus(announcement) {
  if (!announcement.isPublished) return 'DRAFT';
  return isExpired(announcement.expiresAt) ? 'EXPIRED' : 'ACTIVE';
}

export const getActiveAnnouncements = async (user) =>
  db.announcements
    .filter((item) => getAnnouncementStatus(item) === 'ACTIVE')
    .filter((item) => user.role !== 'STUDENT' || item.audience === 'ALL')
    .map((item) => ({ ...item, author: getUserById(item.authorId), isRead: hasRead(item.id, user.id) }))
    .sort((a, b) => String(b.publishedAt).localeCompare(String(a.publishedAt)));

export async function markAnnouncementRead(announcementId, userId) {
  if (hasRead(announcementId, userId)) return;
  db.announcementReads.push({ announcementId, userId, readAt: new Date().toISOString() });
  commit();
}

export async function listAnnouncementsForAdmin() {
  return db.announcements
    .map((item) => ({
      ...item,
      status: getAnnouncementStatus(item),
      author: getUserById(item.authorId),
      readCount: db.announcementReads.filter((row) => row.announcementId === item.id).length,
    }))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

// Does not commit: the caller commits once after all its changes.
function publish(announcement) {
  announcement.publishedAt = new Date().toISOString();
  const recipientIds = db.users
    .filter((user) => user.isActive && ROLES_BY_AUDIENCE[announcement.audience].includes(user.role))
    .map((user) => user.id);
  createNotifications(recipientIds, 'ANUNCIO', announcement.title, 'Hay un nuevo anuncio en el portal.');
}

const logAnnouncement = (adminId, action, announcement) =>
  logAction(adminId, action, 'anuncios', `anuncio: ${announcement.title}`, announcement.id);

function validate({ title, content, expiresAt, isPublished }, existing) {
  if (!title) return 'Escribe el título del anuncio.';
  if (!content) return 'Escribe el contenido del anuncio.';
  if (title.length > MAX_TITLE_LENGTH) return `El título admite hasta ${MAX_TITLE_LENGTH} caracteres.`;
  if (content.length > MAX_CONTENT_LENGTH) return `El contenido admite hasta ${MAX_CONTENT_LENGTH} caracteres.`;
  const dateChanged = expiresAt !== (toDateOnly(existing?.expiresAt) || null);
  if (isExpired(expiresAt) && (isPublished || dateChanged)) return 'La fecha de retiro debe ser posterior a hoy.';
  return '';
}

export async function saveAnnouncement(admin, values, announcementId = null) {
  if (!isAdmin(admin)) return { error: NOT_ALLOWED };
  const existing = announcementId ? findAnnouncement(announcementId) : null;
  if (announcementId && !existing) return { error: NOT_FOUND };

  const data = {
    title: values.title.trim(),
    content: values.content.trim(),
    audience: values.audience,
    expiresAt: values.expiresAt ? toDateOnly(values.expiresAt) : null,
    isPublished: Boolean(values.isPublished),
  };
  const error = validate(data, existing);
  if (error) return { error };

  const wasPublished = existing?.isPublished ?? false;
  const announcement = existing ?? {
    id: nextId('announcements'),
    authorId: admin.id,
    createdAt: new Date().toISOString(),
    publishedAt: null,
  };
  Object.assign(announcement, data);
  if (!existing) db.announcements.push(announcement);

  logAnnouncement(admin.id, existing ? 'EDITAR' : 'CREAR', announcement);
  if (announcement.isPublished && !wasPublished) {
    publish(announcement);
    logAnnouncement(admin.id, 'PUBLICAR', announcement);
  }
  commit();
  return { ok: true };
}

export async function setAnnouncementPublished(admin, announcementId, isPublished) {
  if (!isAdmin(admin)) return { error: NOT_ALLOWED };
  const announcement = findAnnouncement(announcementId);
  if (!announcement) return { error: NOT_FOUND };
  if (announcement.isPublished === isPublished) return { ok: true };
  if (isPublished && isExpired(announcement.expiresAt)) {
    return { error: 'La fecha de retiro ya pasó. Cambia la fecha antes de publicarlo.' };
  }

  announcement.isPublished = isPublished;
  if (isPublished) publish(announcement);
  logAnnouncement(admin.id, isPublished ? 'PUBLICAR' : 'DESPUBLICAR', announcement);
  commit();
  return { ok: true };
}

export async function deleteAnnouncement(admin, announcementId) {
  if (!isAdmin(admin)) return { error: NOT_ALLOWED };
  const announcement = findAnnouncement(announcementId);
  if (!announcement) return { error: NOT_FOUND };
  if (announcement.isPublished) return { error: 'Retira el anuncio antes de eliminarlo.' };

  db.announcements = db.announcements.filter((item) => item.id !== announcementId);
  logAnnouncement(admin.id, 'ELIMINAR', announcement);
  commit();
  return { ok: true };
}