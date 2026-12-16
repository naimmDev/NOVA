import { useState } from 'react';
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

export default function StudentAgendaPage() {
  const version = useDbVersion();
  const { user } = useAuth();
  const showToast = useToast();
  const [startDate, setStartDate] = useState(() => getWeekStart());
  const { data, loading, error, reload } = useAsyncData(
    () => getStudentWeek(user, startDate),
    [user.id, startDate, version],
  );

  const endDate = data?.endDate ?? addDays(startDate, WEEKDAYS.length - 1);
  const weekLabel = `${formatDate(startDate)} – ${formatDate(endDate)}`;
  const hasWeekContent = Boolean(data?.cells.length || data?.notes.length);

  const handleDownload = async () => {
    try {
      await downloadScheduleImage({
        title: 'NOVA · Mi horario',
        subtitle: weekLabel,
        startDate,
        cells: data.cells,
      });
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
  } else if (!data.hasAnyAgendas) {
    content = (
      <EmptyState title="Aún no tienes horario">
        Cuando un docente publique una agenda para tu grupo, aparecerá aquí.
      </EmptyState>
    );
  } else if (!hasWeekContent) {
    content = (
      <EmptyState title="Sin agenda publicada para esta semana">
        No hay actividades ni notas publicadas del {weekLabel}. Prueba navegar a otra semana.
      </EmptyState>
    );
  } else {
    content = (
      <>
        {error && <p className="alert sched-alert" role="alert">{error}</p>}
        <ScheduleGrid startDate={startDate} cells={data.cells} recessAfter={RECESS_AFTER_BLOCK} />
        {data.notes.length > 0 && (
          <div className="sched-extra">
            <h3>Notas de tus docentes</h3>
            <ul className="sched-notes">
              {data.notes.map((note) => (
                <li key={note.id}><b>{note.teacherName}:</b> {note.note}</li>
              ))}
            </ul>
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
            <button type="button" className="btn ghost sm" onClick={handleDownload} disabled={!data?.cells.length}>
              <Icon name="download" /> Descargar PNG
            </button>
            <button type="button" className="btn ghost sm" onClick={() => window.print()} disabled={!data?.cells.length}>
              <Icon name="printer" /> Imprimir
            </button>
          </div>
        }
      />
      <div className="card">
        <div className="toolbar">
          <div className="sched-nav">
            <button
              type="button"
              className="icon-btn no-print"
              onClick={() => setStartDate(data?.prevStartDate ?? addDays(startDate, -7))}
              aria-label="Semana anterior"
            >
              <Icon name="back" />
            </button>
            <b aria-live="polite">{weekLabel}</b>
            <button
              type="button"
              className="icon-btn no-print"
              onClick={() => setStartDate(data?.nextStartDate ?? addDays(startDate, 7))}
              aria-label="Semana siguiente"
            >
              <Icon name="next" />
            </button>
          </div>
          <button
            type="button"
            className="btn ghost sm no-print"
            onClick={() => setStartDate(getWeekStart())}
            disabled={startDate === getWeekStart()}
          >
            Hoy
          </button>
        </div>
        {content}
      </div>
    </>
  );
}