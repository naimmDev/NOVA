import { useState } from 'react';
import EmptyState from '../../components/EmptyState';
import Icon from '../../components/Icon';
import PageHeader from '../../components/PageHeader';
import ScheduleGrid from '../../components/ScheduleGrid';
import { useToast } from '../../components/ToastProvider';
import { useAsyncData } from '../../hooks/useAsyncData';
import { useDbVersion } from '../../hooks/useDbVersion';
import { getStudentWeek } from '../../services/agendaService';
import { RECESS_AFTER_BLOCK, WEEKDAYS, addDays, formatDate, getFullName, getInitials, getWeekStart } from '../../utils/formatters';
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
  const groupLabel = data?.groupNames?.length ? data.groupNames.join(', ') : 'Sin grupo';
  const studentName = getFullName(user);
  const hasWeekContent = Boolean(data?.hasPublishedWeek);

  const handleDownload = async () => {
    try {
      const notesText = data.notes.length
        ? data.notes.map((item) => `${item.teacherName}: ${item.note}`).join(' · ')
        : 'No hay observaciones generales registradas para esta semana.';

      await downloadScheduleImage({
        studentName,
        groupName: groupLabel,
        weekLabel,
        startDate,
        cells: data.cells,
        notesText,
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
        <ScheduleGrid startDate={startDate} mode="student" cells={data.cells} recessAfter={RECESS_AFTER_BLOCK} />
      </>
    );
  }

  return (
    <>
      <PageHeader
        title="Mi horario"
        description="Consulta tus clases y asignaciones de la semana sin complicaciones."
        action={
          <div className="sched-actions no-print">
            <button type="button" className="btn ghost sm" onClick={handleDownload} disabled={!hasWeekContent}>
              <Icon name="download" /> Descargar horario (PNG)
            </button>
            <button type="button" className="btn ghost sm" onClick={() => window.print()} disabled={!hasWeekContent}>
              <Icon name="printer" /> Imprimir
            </button>
          </div>
        }
      />

      <div className="card">
        <div className="toolbar">
          <div className="sched-student-bar">
            <span className="sched-student-pill">
              <span className="avatar sm">{getInitials(user)}</span>
              <span>{studentName} · {groupLabel}</span>
            </span>
            {user.nationalId && (
              <span className="chip">Cédula: {user.nationalId}</span>
            )}
          </div>

          <div className="sched-nav">
            <button
              type="button"
              className="btn ghost sm no-print"
              onClick={() => setStartDate(data?.prevStartDate ?? addDays(startDate, -7))}
            >
              <Icon name="back" /> Semana anterior
            </button>
            <b aria-live="polite">{weekLabel}</b>
            <button
              type="button"
              className="btn ghost sm no-print"
              onClick={() => setStartDate(data?.nextStartDate ?? addDays(startDate, 7))}
            >
              Semana siguiente <Icon name="next" />
            </button>
          </div>
        </div>
        {content}
      </div>

      {data && (
        <div className="card sched-notes-card">
          <div className="sched-notes-view">
            <span className="sched-notes-ico"><Icon name="notes" /></span>
            <div>
              <h3>Notas generales de la semana ({groupLabel})</h3>
              {data.notes.length ? (
                <ul>
                  {data.notes.map((note) => (
                    <li key={note.id}><b>{note.teacherName}:</b> {note.note}</li>
                  ))}
                </ul>
              ) : (
                <p className="muted">No hay observaciones generales registradas para esta semana.</p>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}