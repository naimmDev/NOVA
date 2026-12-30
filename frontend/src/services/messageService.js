import { db, commit, nextId } from './mockDb';
import { getGroupIdsForUser, getGroupsForUser, getStudentsInGroups, getTeachersInGroups, getUserById } from './userService';
import { getFullName } from '../utils/formatters';

const MAX_MESSAGE_LENGTH = 2000;
const MESSAGE_EDIT_WINDOW_MINUTES = 10;
const MESSAGE_EDIT_WINDOW_MS = MESSAGE_EDIT_WINDOW_MINUTES * 60 * 1000;
const EXPIRED_ERROR = `El tiempo límite para editar o eliminar mensajes (${MESSAGE_EDIT_WINDOW_MINUTES} min) ya venció.`;

const isParticipant = (conversationId, userId) =>
  db.conversationParticipants.some((row) => row.conversationId === conversationId && row.userId === userId);

const canModify = (message, userId) =>
  message.senderId === userId &&
  !message.deletedAt &&
  Date.now() - new Date(message.createdAt).getTime() <= MESSAGE_EDIT_WINDOW_MS;

const isUnread = (row, userId) =>
  row.userId === userId && !row.readAt && !db.messages.find((message) => message.id === row.messageId)?.deletedAt;

// Students show their classroom next to the name.
export function getDisplayName(user) {
  if (user?.role !== 'STUDENT') return getFullName(user);
  const groups = getGroupsForUser(user).map((group) => group.name).join(', ');
  return groups ? `${getFullName(user)} · ${groups}` : getFullName(user);
}

export async  function getAllowedContacts(user) {
  const groupIds = getGroupIdsForUser(user);
  let candidates = [];
  if (user.role === 'STUDENT') candidates = getTeachersInGroups(groupIds);
  if (user.role === 'TEACHER') candidates = [...getStudentsInGroups(groupIds), ...getTeachersInGroups(groupIds)];
  const contacts = new Map(candidates.map((candidate) => [candidate.id, candidate]));
  contacts.delete(user.id);
  return [...contacts.values()].sort((a, b) => getFullName(a).localeCompare(getFullName(b), 'es'));
}

export async function getConversationsForUser(userId) {
  return db.conversations
    .filter((conversation) => isParticipant(conversation.id, userId))
    .map((conversation) => {
      const otherId = db.conversationParticipants.find(
        (row) => row.conversationId === conversation.id && row.userId !== userId,
      )?.userId;
      const messages = db.messages.filter((message) => message.conversationId === conversation.id);
      const messageIds = new Set(messages.map((message) => message.id));
      return {
        id: conversation.id,
        participant: getUserById(otherId),
        lastMessage: messages.at(-1) ?? null,
        unreadCount: db.messageReads.filter((row) => messageIds.has(row.messageId) && isUnread(row, userId)).length,
        updatedAt: conversation.updatedAt,
      };
    })
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export async function getMessages(conversationId, userId) {
  if (!isParticipant(conversationId, userId)) return [];
  return db.messages
    .filter((message) => message.conversationId === conversationId)
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
    .map((message) => ({ ...message, canEdit: canModify(message, userId) }));
}

function validateContent(content) {
  if (!content) return 'Escribe un mensaje antes de enviarlo.';
  if (content.length > MAX_MESSAGE_LENGTH) return `El mensaje admite hasta ${MAX_MESSAGE_LENGTH} caracteres.`;
  return '';
}

export async function sendMessage({ conversationId, senderId, content }) {
  const text = String(content ?? '').trim();
  const error = validateContent(text);
  if (error) return { error };
  if (!isParticipant(conversationId, senderId)) return { error: 'No participas en esta conversación.' };

  const now = new Date().toISOString();
  const message = { id: nextId('messages'), conversationId, senderId, content: text, createdAt: now };
  db.messages.push(message);
  db.conversationParticipants
    .filter((row) => row.conversationId === conversationId && row.userId !== senderId)
    .forEach((row) => db.messageReads.push({ messageId: message.id, userId: row.userId, readAt: null }));
  db.conversations.find((conversation) => conversation.id === conversationId).updatedAt = now;
  commit();
  return { ok: true };
}

export async function editMessage({ messageId, userId, content }) {
  const message = db.messages.find((item) => item.id === messageId);
  if (!message || !canModify(message, userId)) return { error: EXPIRED_ERROR };
  const text = String(content ?? '').trim();
  const error = validateContent(text);
  if (error) return { error };
  Object.assign(message, { content: text, editedAt: new Date().toISOString() });
  commit();
  return { ok: true };
}

export async function deleteMessage({ messageId, userId }) {
  const message = db.messages.find((item) => item.id === messageId);
  if (!message || !canModify(message, userId)) return { error: EXPIRED_ERROR };
  message.deletedAt = new Date().toISOString();
  commit();
  return { ok: true };
}

export async function markConversationRead(conversationId, userId) {
  const readAt = new Date().toISOString();
  const unread = db.messageReads.filter(
    (row) =>
      isUnread(row, userId) &&
      db.messages.find((message) => message.id === row.messageId)?.conversationId === conversationId,
  );
  unread.forEach((row) => { row.readAt = readAt; });
  if (unread.length) commit();
}

export async function findOrCreateConversation(user, contactId) {
    if (!(await getAllowedContacts(user)).some((contact) => contact.id === contactId)) {
    return { error: 'No puedes escribirle a este usuario.' };
  }
  const existing = db.conversations.find(
    (conversation) => isParticipant(conversation.id, user.id) && isParticipant(conversation.id, contactId),
  );
  if (existing) return { conversationId: existing.id };

  const now = new Date().toISOString();
  const conversation = { id: nextId('conversations'), createdAt: now, updatedAt: now };
  db.conversations.push(conversation);
  db.conversationParticipants.push(
    { conversationId: conversation.id, userId: user.id },
    { conversationId: conversation.id, userId: contactId },
  );
  commit();
  return { conversationId: conversation.id };
}

export const getUnreadMessageCount = async(userId) => db.messageReads.filter((row) => isUnread(row, userId)).length;