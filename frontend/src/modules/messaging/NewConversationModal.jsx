import { useState } from 'react';
import Modal from '../../components/Modal';
import EmptyState from '../../components/EmptyState';
import SearchBox from '../../components/SearchBox';
import { getAllowedContacts, getDisplayName } from '../../services/messageService';
import { ROLE_LABELS, getInitials } from '../../utils/formatters';
import { useAsyncData } from '../../hooks/useAsyncData';

const FILTERS = [
  { id: 'ALL', label: 'Todos' },
  { id: 'TEACHER', label: 'Docentes' },
  { id: 'STUDENT', label: 'Estudiantes' },
];

export default function NewConversationModal({ user, onClose, onSelect }) {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('ALL');
  const text = query.trim().toLowerCase();
    const { data } = useAsyncData(() => getAllowedContacts(user), [user.id]);
  const contacts =(data ?? []).filter (
    (contact) =>
      (filter === 'ALL' || contact.role === filter) &&
      `${getDisplayName(contact)} ${contact.email}`.toLowerCase().includes(text),
  );

  return (
    <Modal title="Nuevo mensaje" onClose={onClose}>
      <SearchBox value={query} onChange={setQuery} placeholder="Buscar por nombre o salón" />
      {user.role === 'TEACHER' && (
        <div className="tabs contact-filter">
          {FILTERS.map((item) => (
            <button key={item.id} type="button" className={filter === item.id ? 'on' : ''}
              aria-pressed={filter === item.id} onClick={() => setFilter(item.id)}>
              {item.label}
            </button>
          ))}
        </div>
      )}
      <div className="contact-list">
        {contacts.length ? contacts.map((contact) => (
          <button key={contact.id} type="button" className="convo" onClick={() => onSelect(contact.id)}>
            <span className="avatar sm">{getInitials(contact)}</span>
            <span className="info">
              <b>{getDisplayName(contact)}</b>
              <small>{ROLE_LABELS[contact.role]} · {contact.email}</small>
            </span>
          </button>
        )) : <EmptyState title="Sin resultados">No hay personas que coincidan.</EmptyState>}
      </div>
    </Modal>
  );
}