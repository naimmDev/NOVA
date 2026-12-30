import { useState } from 'react';
import EmptyState from '../../components/EmptyState';
import PageHeader from '../../components/PageHeader';
import SearchBox from '../../components/SearchBox';
import { useDbVersion } from '../../hooks/useDbVersion';
import { getActiveAnnouncements, markAnnouncementRead } from '../../services/announcementService';
import { formatDate, formatLocalDate, getFullName } from '../../utils/formatters';
import { useAuth } from '../auth/AuthContext';
import { useAsyncData } from '../../hooks/useAsyncData';

// Read-only for students and teachers: only administrators create announcements (RF-10).
export default function AnnouncementsPage() {
  const { user } = useAuth();
  const version = useDbVersion();
  const { data, loading, error } = useAsyncData(() => getActiveAnnouncements(user), [user.id, version]);
  const [query, setQuery] = useState('');
  const text = query.trim().toLowerCase();
  const announcements = (data ?? []).filter(
    (announcement) => !text || `${announcement.title} ${announcement.content}`.toLowerCase().includes(text),
  );
  
  return (
    <>
      <PageHeader title="Anuncios" description="Comunicados y avisos vigentes de la escuela." />
      <div className="card">
        <div className="toolbar">
          <span />
          <SearchBox value={query} onChange={setQuery} placeholder="Buscar en anuncios" />
        </div>
        {announcements.length ? (
          <div className="posts">
            {announcements.map((announcement) => (
              <article key={announcement.id} className="post">
                <h3>{announcement.title}</h3>
                <p className="meta">
                  Publicado el {formatLocalDate(announcement.publishedAt)} · {getFullName(announcement.author)}
                  {announcement.expiresAt && ` · Vigente hasta el ${formatDate(announcement.expiresAt)}`}
                </p>
                <p className="body">{announcement.content}</p>
                {announcement.isRead ? (
                  <small className="muted">✓ Leído</small>
                ) : (
                  <button type="button" className="btn ghost sm" onClick={() => markAnnouncementRead(announcement.id, user.id)}>
                    Marcar como leído
                  </button>
                )}
              </article>
            ))}
          </div>
        ) : (
          <EmptyState title={query ? 'Sin resultados' : 'No hay anuncios vigentes'}>
            {query ? 'Prueba con otra búsqueda.' : 'Cuando la administración publique uno, lo verás aquí.'}
          </EmptyState>
        )}
        <div className="foot">{announcements.length} {announcements.length === 1 ? 'anuncio' : 'anuncios'}</div>
      </div>
    </>
  );
}