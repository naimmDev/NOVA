import { Fragment, useEffect, useRef, useState } from 'react';
import NewConversationModal from './NewConversationModal';
import ConfirmModal from '../../components/ConfirmModal';
import EmptyState from '../../components/EmptyState';
import Icon from '../../components/Icon';
import PageHeader from '../../components/PageHeader';
import SearchBox from '../../components/SearchBox';
import { useDbVersion } from '../../hooks/useDbVersion';
import {
  deleteMessage, editMessage, findOrCreateConversation, getConversationsForUser,
  getDisplayName, getMessages, markConversationRead, sendMessage,
} from '../../services/messageService';
import { ROLE_LABELS, formatDayLabel, formatTime, getInitials, timeAgo } from '../../utils/formatters';
import { useAuth } from '../auth/AuthContext';
import { useAsyncData } from '../../hooks/useAsyncData';

const getPreview = (message) => {
  if (!message) return 'Sin mensajes';
  return message.deletedAt ? 'Mensaje eliminado' : message.content;
};

export default function MessagesPage() {
   const version = useDbVersion();
  const { user } = useAuth();
  const [selectedId, setSelectedId] = useState(null);
  const [query, setQuery] = useState('');
  const [draft, setDraft] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);
  const [error, setError] = useState('');
  const [newOpen, setNewOpen] = useState(false);
  const [limit, setLimit] = useState(30);
  const threadRef = useRef(null);

  const text = query.trim().toLowerCase();
    const { data: conversationsData } = useAsyncData(() => getConversationsForUser(user.id), [user.id, version]);
  const allConversations = conversationsData ?? [];
  const conversations = allConversations.filter(
    (conversation) => getDisplayName(conversation.participant).toLowerCase().includes(text),
  );
  const selected = allConversations.find((conversation) => conversation.id === selectedId) ?? null;

  const { data: thread } = useAsyncData(
    async () => ({ id: selectedId, rows: selectedId ? await getMessages(selectedId, user.id) : [] }),
    [user.id, selectedId, version],
  );
  const messages = thread?.id === selectedId ? thread.rows : [];

  useEffect(() => {
    if (selectedId) markConversationRead(selectedId, user.id);
  }, [selectedId, user.id, messages.length]);

  useEffect(() => {
    if (threadRef.current) threadRef.current.scrollTop = threadRef.current.scrollHeight;
  }, [selectedId, messages.length]);

  const resetComposer = () => {
    setEditingId(null);
    setDraft('');
    setError('');
  };

  const selectConversation = (id) => {
    setSelectedId(id);
    resetComposer();
        setLimit(30);
  };

    const handleSubmit = async () => {
    if (!selected) return;
    const result = editingId
      ? await editMessage({ messageId: editingId, userId: user.id, content: draft })
      : await sendMessage({ conversationId: selected.id, senderId: user.id, content: draft });
    if (result.error) setError(result.error);
    else resetComposer();
  };

  const startEditing = (message) => {
    setEditingId(message.id);
    setDraft(message.content);
    setError('');
  };

    const handleDelete = async () => {
    const result = await deleteMessage({ messageId: deletingId, userId: user.id });
    setDeletingId(null);
    resetComposer();
    if (result.error) setError(result.error);
  };

  const handleKeyDown = (event) => {
    if (event.nativeEvent.isComposing || event.key !== 'Enter' || event.shiftKey) return;
    event.preventDefault();
    handleSubmit();
  };

  const handleSelectContact = async (contactId) => {
    const result = await findOrCreateConversation(user, contactId);
    setNewOpen(false);
    if (result.conversationId) selectConversation(result.conversationId);
  };

  return (
    <>
      <PageHeader title="Mensajes" description="Conversa con las personas de la escuela." />
      <div className={`card msg-layout${selected ? ' open' : ''}`}>
        <div className="convo-pane">
          <div className="convo-head">
            <button type="button" className="btn primary sm" onClick={() => setNewOpen(true)}>
              <Icon name="plus" /> Nuevo mensaje
            </button>
            <SearchBox value={query} onChange={setQuery} placeholder="Buscar conversaciones" />
          </div>
          <div className="convo-list">
           {!conversationsData ? <EmptyState title="Cargando…" /> : conversations.length ? conversations.map((conversation) => (
              <button key={conversation.id} type="button"
                className={`convo${conversation.id === selectedId ? ' on' : ''}`}
                onClick={() => selectConversation(conversation.id)}>
                <span className="avatar sm">{getInitials(conversation.participant)}</span>
                <span className="info">
                  <b>{getDisplayName(conversation.participant)}</b>
                  <small>{getPreview(conversation.lastMessage)}</small>
                </span>
                <span className="meta">
                  {conversation.lastMessage && <span>{timeAgo(conversation.lastMessage.createdAt)}</span>}
                  {conversation.unreadCount > 0 && <span className="unread">{conversation.unreadCount}</span>}
                </span>
              </button>
            )) : <EmptyState title="Sin conversaciones">Empieza una con «Nuevo mensaje».</EmptyState>}
          </div>
        </div>

        <div className="thread-pane">
          {selected ? (
            <>
              <div className="thread-head">
                <button type="button" className="icon-btn back-btn" onClick={() => setSelectedId(null)}
                  aria-label="Volver a las conversaciones">
                  <Icon name="back" />
                </button>
                <span className="avatar sm">{getInitials(selected.participant)}</span>
                <div>
                  <b>{getDisplayName(selected.participant)}</b>
                  <small className="muted"> · {ROLE_LABELS[selected.participant?.role]}</small>
                </div>
              </div>
              <div className="thread" ref={threadRef} role="log" aria-live="polite">
               {messages.length > limit && (
  <button type="button" className="btn ghost sm" onClick={() => setLimit(limit + 30)}>
    Ver anteriores
  </button>
)}
{messages.slice(-limit).map((message, index) => {
                  const day = formatDayLabel(message.createdAt);
                  const isNewDay = index === 0 || day !== formatDayLabel(messages[index - 1].createdAt);
                  return (
                    <Fragment key={message.id}>
                      {isNewDay && <div className="chat-day">{day}</div>}
                      <div className={`bubble${message.senderId === user.id ? ' mine' : ''}${message.deletedAt ? ' deleted' : ''}`}>
                        {message.deletedAt ? 'Mensaje eliminado' : message.content}
                        <time dateTime={message.createdAt}>
                          {formatTime(message.createdAt)}{message.editedAt && !message.deletedAt ? ' · editado' : ''}
                        </time>
                        {message.canEdit && (
                          <div className="bubble-actions">
                            <button type="button" onClick={() => startEditing(message)}>Editar</button>
                            <button type="button" onClick={() => setDeletingId(message.id)}>Borrar</button>
                          </div>
                        )}
                      </div>
                    </Fragment>
                  );
                })}
              </div>
              {error && <div className="alert composer-alert" role="alert">{error}</div>}
              <div className="composer">
                <textarea rows="2" value={draft} placeholder="Escribe un mensaje…" aria-label="Mensaje"
                  onChange={(event) => setDraft(event.target.value)} onKeyDown={handleKeyDown} />
                {editingId && <button type="button" className="btn ghost" onClick={resetComposer}>Cancelar</button>}
                <button type="button" className="btn primary" onClick={handleSubmit}>
                  <Icon name="send" /> {editingId ? 'Guardar' : 'Enviar'}
                </button>
              </div>
            </>
          ) : (
            <EmptyState title="Selecciona una conversación">O empieza una nueva.</EmptyState>
          )}
        </div>
      </div>
      {newOpen && <NewConversationModal user={user} onClose={() => setNewOpen(false)} onSelect={handleSelectContact} />}
      {deletingId && (
        <ConfirmModal title="Borrar mensaje" confirmLabel="Borrar" onConfirm={handleDelete} onClose={() => setDeletingId(null)}>
          <p>¿Borrar este mensaje para ambos?</p>
        </ConfirmModal>
      )}
    </>
  );
}