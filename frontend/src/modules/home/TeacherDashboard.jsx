import Chips from '../../components/Chips';
import EmptyState from '../../components/EmptyState';
import PageHeader from '../../components/PageHeader';
import StatCard from '../../components/StatCard';
import { useAsyncData } from '../../hooks/useAsyncData';
import { useDbVersion } from '../../hooks/useDbVersion';
import { getTeacherAgendasOverview } from '../../services/agendaService';
import { getActiveAnnouncements } from '../../services/announcementService';
import { getUnreadMessageCount } from '../../services/messageService';
import { getUserAcademics } from '../../services/userService';
import { PERIOD_LABELS, formatDate, formatLocalDate } from '../../utils/formatters';
import { useAuth } from '../auth/AuthContext';

const MAX_RECENT_ITEMS = 4;

export default function TeacherDashboard() {
  const version = useDbVersion();
  const { user } = useAuth();
  const { data: overview, loading, error } = useAsyncData(
    () => getTeacherAgendasOverview(user.id, { page: 1, limit: 20 }),
    [user.id, version],
  );

    const { data: academics } = useAsyncData(() => getUserAcademics(user), [user.id, version]);
  const groups = academics?.groups ?? [];
  const agendas = overview?.rows ?? [];
  const published = agendas.filter((agenda) => agenda.isPublished).length;
    const { data: announcementsData } = useAsyncData(() => getActiveAnnouncements(user), [user.id, version]);
  const announcements = announcementsData ?? [];
  const { data: unreadMessages } = useAsyncData(() => getUnreadMessageCount(user.id), [user.id, version]);

  return (
    <>
      <PageHeader title={`Hola, ${user.firstName}`} description="El estado de tus agendas y las novedades de la escuela." />
      <div className="stats">
        <StatCard icon="calendar" label="Agendas publicadas" value={published} hint="visibles para estudiantes" />
        <StatCard icon="edit" label="Borradores" value={agendas.length - published} hint="sin publicar" />
        <StatCard icon="layers" label="Grupos que atiendes" value={groups.length} hint="activos este período" />
                <StatCard icon="message" label="Mensajes sin leer" value={unreadMessages ?? 0} hint="en tus conversaciones" />
      </div>
      <div className="two">
        <div className="card pad">
          <h3>Mis agendas recientes</h3>
          {error && !overview ? (
            <div className="alert" role="alert">{error}</div>
          ) : loading && !overview ? (
            <EmptyState title="Cargando…" />
          ) : agendas.length ? (
            <ul className="feed">
              {agendas.slice(0, MAX_RECENT_ITEMS).map((agenda) => (
                <li key={agenda.id}>
                  <span className="dot" />
                  <div>
                    <p>Agenda {PERIOD_LABELS[agenda.period]} · {agenda.cellsCount} {agenda.cellsCount === 1 ? 'bloque' : 'bloques'}</p>
                    <small>{formatDate(agenda.startDate)} – {formatDate(agenda.endDate)} · {agenda.isPublished ? 'Publicada' : 'Borrador'}</small>
                  </div>
                </li>
              ))}
            </ul>
          ) : <p className="muted">Todavía no has creado agendas.</p>}
          <p className="card-foot"><a className="link" href="#agenda">Gestionar mis agendas</a></p>
        </div>
        <div className="card pad">
          <h3>Mis grupos</h3>
          <Chips items={groups} />
          <h3 className="section-gap">Anuncios recientes</h3>
          {announcements.length ? (
            <ul className="feed">
              {announcements.slice(0, MAX_RECENT_ITEMS).map((announcement) => (
                <li key={announcement.id}>
                  <span className="dot" />
                  <div>
                    <p>{announcement.title}</p>
                    <small>Publicado el {formatLocalDate(announcement.publishedAt)}</small>
                  </div>
                </li>
              ))}
            </ul>
          ) : <p className="muted">No hay anuncios vigentes.</p>}
        </div>
      </div>
    </>
  );
}