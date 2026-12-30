import EmptyState from '../../components/EmptyState';
import PageHeader from '../../components/PageHeader';
import StatCard from '../../components/StatCard';
import { useAsyncData } from '../../hooks/useAsyncData';
import { useDbVersion } from '../../hooks/useDbVersion';
import { getStudentCurrentAgendaSummary } from '../../services/agendaService';
import { getActiveAnnouncements } from '../../services/announcementService';
import { getUnreadMessageCount } from '../../services/messageService';
import { getUnreadNotificationCount } from '../../services/notificationService';
import { getUserAcademics } from '../../services/userService';import { formatDate, formatLocalDate } from '../../utils/formatters';
import { useAuth } from '../auth/AuthContext';

const MAX_RECENT_ANNOUNCEMENTS = 3;

export default function StudentDashboard() {
  const version = useDbVersion();
  const { user } = useAuth();
  const { data: summary, loading, error } = useAsyncData(
    () => getStudentCurrentAgendaSummary(user),
    [user.id, version],
  );

   const { data: academics } = useAsyncData(() => getUserAcademics(user), [user.id, version]);
  const groups = academics?.groups ?? [];
  const currentSubjects = summary?.subjects ?? [];
    const { data: announcementsData } = useAsyncData(() => getActiveAnnouncements(user), [user.id, version]);
  const announcements = announcementsData ?? [];
  const { data: unreadMessages } = useAsyncData(() => getUnreadMessageCount(user.id), [user.id, version]);
  const { data: unreadNotifications } = useAsyncData(() => getUnreadNotificationCount(user.id), [user.id, version]);
  return (
    <>
      <PageHeader
        title={`Hola, ${user.firstName}`}
                description={!academics ? 'Cargando…' : groups.length ? `Grupo ${groups.join(', ')}` : 'Aún no tienes un grupo asignado.'}
      />
      <div className="stats">
        <StatCard icon="calendar" label="Materias con agenda" value={currentSubjects.length} hint="en curso esta semana" />
        <StatCard icon="bell" label="Anuncios vigentes" value={announcements.length} hint="de la escuela" />
                <StatCard icon="message" label="Mensajes sin leer" value={unreadMessages ?? 0} hint="en tus conversaciones" />
        <StatCard icon="inbox" label="Notificaciones nuevas" value={unreadNotifications ?? 0} hint="por revisar" /> </div>
      <div className="two">
        <div className="card pad">
          <h3>Agenda de esta semana</h3>
          {error && !summary ? (
            <div className="alert" role="alert">{error}</div>
          ) : loading && !summary ? (
            <EmptyState title="Cargando…" />
          ) : currentSubjects.length ? (
            <ul className="feed">
              {currentSubjects.map((item) => (
                <li key={item.key}>
                  <span className="dot" />
                  <div>
                    <p>{item.subjectName} · {item.teacherName}</p>
                    <small>{formatDate(item.startDate)} – {formatDate(item.endDate)} · {item.count} {item.count === 1 ? 'actividad' : 'actividades'}</small>
                  </div>
                </li>
              ))}
            </ul>
          ) : <p className="muted">No tienes actividades publicadas esta semana.</p>}
          <p className="card-foot"><a className="link" href="#agenda">Ver toda mi agenda</a></p>
        </div>
        <div className="card pad">
          <h3>Anuncios recientes</h3>
          {announcements.length ? (
            <ul className="feed">
              {announcements.slice(0, MAX_RECENT_ANNOUNCEMENTS).map((announcement) => (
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
          <p className="card-foot"><a className="link" href="#announcements">Ver todos los anuncios</a></p>
        </div>
      </div>
    </>
  );
}