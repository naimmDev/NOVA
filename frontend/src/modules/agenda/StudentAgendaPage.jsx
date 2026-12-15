import { useState } from 'react';
import AgendaCard from './AgendaCard';
import EmptyState from '../../components/EmptyState';
import Icon from '../../components/Icon';
import PageHeader from '../../components/PageHeader';
import ScheduleGrid from '../../components/ScheduleGrid';
import { useToast } from '../../components/ToastProvider';
import { useAsyncData } from '../../hooks/useAsyncData';
import { useDbVersion } from '../../hooks/useDbVersion';
import { getStudentWeek } from '../../services/agendaService';

import { RECESS_AFTER_BLOCK, WEEKDAYS, addDays, formatDate, getWeekStart } from '../../utils/formatters';
import { downloadScheduleImage } from '../../utils/scheduleImage';
import { useAuth } from '../auth/AuthContext';

const DAYS_PER_WEEK = 7;

export default function StudentAgendaPage() {
  const version = useDbVersion();
  const { user } = useAuth();
  const showToast = useToast();
  const [weekStart, setWeekStart] = useState(() => getWeekStart());
  const { data, loading, error, reload } = useAsyncData(() => getStudentWeek(user, weekStart), [user.id, weekStart, version]);

  const weekLabel = `${formatDate(weekStart)} – ${formatDate(addDays(weekStart, WEEKDAYS.length - 1))}`;
  const moveWeek = (weeks) => setWeekStart((current) => addDays(current, weeks * DAYS_PER_WEEK));

  const handleDownload = async () => {
    try {
      await downloadScheduleImage({ title: 'NOVA · Mi horario', subtitle: weekLabel, weekStart, cells: data.cells });
    } catch {
      showToast('No se pudo descargar la imagen. Intenta de nuevo.');
    }
  };

  let content;
  if (!data && loading) {
    content = <div className="empty">Cargando horario…</div>;
  } else if (!data) {
    content = (
      <div className="empty">
        <b>{error}</b>
        <button type="button" className="btn ghost sm" onClick={reload}>Reintentar</button>
      </div>
    );
  } else if (!data.hasAgendas) {
    content = (
      <EmptyState title="Aún no tienes horario">
        Cuando un docente publique una agenda para ti, aparecerá aquí.
      </EmptyState>
    );
  } else {
    content = (
      <>
        {error && <p className="alert sched-alert" role="alert">{error}</p>}
        <ScheduleGrid weekStart={weekStart} cells={data.cells} recessAfter={RECESS_AFTER_BLOCK} />
        {data.notes.length > 0 && (
          <div className="sched-extra">
            <h3>Notas de tus docentes</h3>
            <ul className="sched-notes">
              {data.notes.map((note) => (
                <li key={note.id}><b>{note.subject}:</b> {note.text}</li>
              ))}
            </ul>
          </div>
        )}
        {data.unscheduled.length > 0 && (
          <div className="sched-extra">
            <h3>Otras actividades de la semana</h3>
            <div className="agenda-grid">
              {data.unscheduled.map((agenda) => <AgendaCard key={agenda.id} agenda={agenda} showTeacher />)}
            </div>
          </div>
        )}
      </>
    );
  }

  return (
    <>
      <PageHeader
        title="Mi horario"
        description="Tu horario semanal con las actividades que publican tus docentes."
        action={
          <div className="sched-actions no-print">
            <button type="button" className="btn ghost sm" onClick={handleDownload} disabled={!data?.hasAgendas}>
              <Icon name="download" /> Descargar PNG
            </button>
            <button type="button" className="btn ghost sm" onClick={() => window.print()} disabled={!data?.hasAgendas}>
              <Icon name="printer" /> Imprimir
            </button>
          </div>
        }
      />
      <div className="card">
        <div className="toolbar">
          <div className="sched-nav">
            <button type="button" className="icon-btn no-print" onClick={() => moveWeek(-1)} aria-label="Semana anterior">
              <Icon name="back" />
            </button>
            <b aria-live="polite">{weekLabel}</b>
            <button type="button" className="icon-btn no-print" onClick={() => moveWeek(1)} aria-label="Semana siguiente">
              <Icon name="next" />
            </button>
          </div>
          <button
            type="button"
            className="btn ghost sm no-print"
            onClick={() => setWeekStart(getWeekStart())}
            disabled={weekStart === getWeekStart()}
          >
            Hoy
          </button>
        </div>
        {content}
      </div>
    </>
  );
}