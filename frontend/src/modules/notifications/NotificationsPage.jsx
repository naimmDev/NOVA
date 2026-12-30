import { useState } from 'react';
import EmptyState from '../../components/EmptyState';
import Icon from '../../components/Icon';
import PageHeader from '../../components/PageHeader';
import { useDbVersion } from '../../hooks/useDbVersion';
import {
  getNotificationsForUser,
  getUnreadNotificationCount,
  markAllNotificationsRead,
  markNotificationRead,
} from '../../services/notificationService';
import { timeAgo } from '../../utils/formatters';
import { useAuth } from '../auth/AuthContext';
import { useAsyncData } from '../../hooks/useAsyncData';

const TYPE_CONFIG = {
  AGENDA: { icon: 'calendar', target: '#agenda' },
  ANUNCIO: { icon: 'bell', target: '#announcements' },
  MENSAJE: { icon: 'message', target: '#messages' },
};
const DEFAULT_TYPE = { icon: 'bell', target: '#notifications' };

const PAGE_SIZE = 10;

export default function NotificationsPage() {
  const version = useDbVersion();
  const { user } = useAuth();
    const { data, loading, error } = useAsyncData(
    () => getNotificationsForUser(user.id),
    [user.id, version],
  );
  const notifications = data ?? [];
    const { data: unreadData } = useAsyncData(() => getUnreadNotificationCount(user.id), [user.id, version]);
  const unreadCount = unreadData ?? 0;
  const [limit, setLimit] = useState(PAGE_SIZE);

  return (
    <>
      <PageHeader
        title="Notificaciones"
        description="Avisos sobre nuevas agendas, anuncios y mensajes."
        action={unreadCount > 0 && (
          <button type="button" className="btn ghost" onClick={() => markAllNotificationsRead(user.id)}>Marcar todas como leídas</button>
        )}
      />
      <div className="card">
       {!data ? (
  <EmptyState title={loading ? 'Cargando…' : error} />
) : notifications.length ? (
          <ul className="notif-list">
            {notifications.slice(0, limit).map((notification) => {
              const config = TYPE_CONFIG[notification.tipo] ?? DEFAULT_TYPE;
              return (
                <li key={notification.id}>
                  <a href={config.target} className={`notif${notification.leida ? '' : ' new'}`} onClick={() => markNotificationRead(notification.id, user.id)}>
                    <span className="ico"><Icon name={config.icon} /></span>
                    <span className="info">
                      <b>{notification.titulo}</b>
                      <span>{notification.mensaje}</span>
                      <small>{timeAgo(notification.createdAt)}</small>
                    </span>
                  </a>
                </li>
              );
            })}
          </ul>
        ) : (
          <EmptyState title="No tienes notificaciones">Te avisaremos aquí cuando haya novedades.</EmptyState>
        )}
        {notifications.length > limit && (
  <div className="foot">
    <button type="button" className="btn ghost sm" onClick={() => setLimit(limit + PAGE_SIZE)}>
      Ver más
    </button>
  </div>
)}
      </div>
    </>
  );
}