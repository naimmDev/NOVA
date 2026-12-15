import { useState } from 'react';
import AssignmentModal from './AssignmentModal';
import EmptyState from '../../components/EmptyState';
import Icon from '../../components/Icon';
import PageHeader from '../../components/PageHeader';
import ScheduleGrid from '../../components/ScheduleGrid';
import { useToast } from '../../components/ToastProvider';
import { useAsyncData } from '../../hooks/useAsyncData';
import { useDbVersion } from '../../hooks/useDbVersion';
import { getTeacherWeek, saveTeacherWeek } from '../../services/agendaService';
import { RECESS_AFTER_BLOCK, WEEKDAYS, addDays, formatDate, getFullName, getWeekStart } from '../../utils/formatters';
import { useAuth } from '../auth/AuthContext';

const DAYS_PER_WEEK = 7;
const STATUS_BADGES = {
  PUBLISHED: { label: 'Publicada', className: 'ok' },
  DRAFT: { label: 'Borrador guardado', className: 'off' },
  NEW: { label: 'Sin publicar', className: 'off' },
};
const UNSAVED_BADGE = { label: 'Cambios sin guardar', className: 'warn' };
const CLEARED_CELL = { tipo: 'SIN_ASIGNACION', detalle: '' };

export default function TeacherAgendaPage() {
  const version = useDbVersion();
  const { user } = useAuth();
  const showToast = useToast();
  const [weekStart, setWeekStart] = useState(() => getWeekStart());
  const [edits, setEdits] = useState({}); // "dia-bloque" -> { tipo, detalle } not saved yet
  const [noteEdits, setNoteEdits] = useState({}); // grupoId -> text not saved yet
  const [noteGroupId, setNoteGroupId] = useState(null);
  const [editingKey, setEditingKey] = useState(null);
  const { data, loading, error, reload } = useAsyncData(() => getTeacherWeek(user.id, weekStart), [user.id, weekStart, version]);

  const weekEnd = addDays(weekStart, WEEKDAYS.length - 1);
  const weekLabel = `${formatDate(weekStart)} – ${formatDate(weekEnd)}`;
  const isDirty = Object.keys(edits).length > 0 || Object.keys(noteEdits).length > 0;

  const cells = (data?.cells ?? []).map((cell) => ({ ...cell, ...edits[cell.key] }));
  const notes = { ...data?.notes, ...noteEdits };
  const activeGroupId = noteGroupId ?? data?.groups[0]?.id;
  const canEditNote = Boolean(data?.editable) && cells.some((cell) => cell.grupoId === activeGroupId && cell.detalle.trim());
  const editingCell = cells.find((cell) => cell.key === editingKey);
  const gridCells = cells.map((cell) => ({
    key: cell.key,
    dia: cell.dia,
    bloque: cell.bloque,
    tipo: cell.tipo,
    subject: `${cell.group} · ${cell.subject}`,
    detalle: cell.detalle || 'Sin asignación',
    teacher: '',
  }));

  const canSaveDraft = Boolean(data?.editable) && isDirty && data.status !== 'PUBLISHED';
  const canPublish = Boolean(data?.editable) && cells.length > 0 && (isDirty || data.status === 'DRAFT');
  const badge = isDirty ? UNSAVED_BADGE : STATUS_BADGES[data?.status ?? 'NEW'];
  const banner = data?.editable
    ? { title: `Edición abierta · hasta el ${formatDate(weekEnd)}`, text: 'Después de esa fecha la agenda queda en solo lectura.' }
    : { title: 'Tope de edición vencido · Solo lectura', text: 'Esta agenda ya no admite modificaciones para evitar cambios imprevistos.' };

  const goToWeek = (next) => {
    if (isDirty) {
      showToast('Guarda o publica los cambios antes de cambiar de semana.');
      return;
    }
    setWeekStart(next);
  };

  const updateCell = (key, value) => {
    setEdits((current) => ({ ...current, [key]: value }));
    setEditingKey(null);
  };

  const handleSave = (publicada) => {
    const result = saveTeacherWeek(user, weekStart, cells, notes, publicada);
    if (result.error) {
      showToast(result.error);
      return;
    }
    setEdits({});
    setNoteEdits({});
    showToast(publicada ? 'Semana publicada' : 'Borrador guardado');
  };

  let content;
  if (!data && loading) {
    content = <div className="empty">Cargando agenda…</div>;
  } else if (!data) {
    content = (
      <div className="empty">
        <b>{error}</b>
        <button type="button" className="btn ghost sm" onClick={reload}>Reintentar</button>
      </div>
    );
  } else if (!data.cells.length) {
    content = (
      <EmptyState title="Aún no tienes horario asignado">
        La administración debe asignarte tus grupos y bloques de clase para que puedas llenar tu agenda.
      </EmptyState>
    );
  } else {
    content = (
      <>
        {error && <p className="alert sched-alert" role="alert">{error}</p>}
        <ScheduleGrid
          weekStart={weekStart}
          cells={gridCells}
          emptyLabel="Hora libre"
          recessAfter={RECESS_AFTER_BLOCK}
          onSelect={data.editable ? (dia, bloque) => setEditingKey(`${dia}-${bloque}`) : undefined}
        />
      </>
    );
  }

  return (
    <>
      <PageHeader title="Mis agendas" description="Haz clic en cualquier bloque asignado para registrar tareas o materiales." />
      <div className="card">
        {data && (
          <div className="sched-banner">
            <Icon name="calendar" />
            <div>
              <b>{banner.title}</b>
              <p>{banner.text}</p>
            </div>
            <span className={`badge ${badge.className}`}>{badge.label}</span>
          </div>
        )}
        <div className="toolbar">
          <div className="sched-who">
            <b>Prof. {getFullName(user)}</b>
            <div className="sched-nav">
              <button type="button" className="icon-btn" onClick={() => goToWeek(addDays(weekStart, -DAYS_PER_WEEK))} aria-label="Semana anterior">
                <Icon name="back" />
              </button>
              <b aria-live="polite">{weekLabel}</b>
              <button type="button" className="icon-btn" onClick={() => goToWeek(addDays(weekStart, DAYS_PER_WEEK))} aria-label="Semana siguiente">
                <Icon name="next" />
              </button>
            </div>
            <button type="button" className="btn ghost sm" onClick={() => goToWeek(getWeekStart())} disabled={weekStart === getWeekStart()}>Hoy</button>
          </div>
          <div className="sched-actions">
            <button type="button" className="btn ghost" onClick={() => handleSave(false)} disabled={!canSaveDraft}>Guardar borrador</button>
            <button type="button" className="btn primary" onClick={() => handleSave(true)} disabled={!canPublish}>
              {data?.status === 'PUBLISHED' ? 'Actualizar publicación' : 'Publicar semana'}
            </button>
          </div>
        </div>
        {content}
      </div>

      {data?.cells.length > 0 && (
        <div className="card sched-notes-card">
          <div className="toolbar">
            <div>
              <h3>Notas generales del grupo</h3>
              <small className="muted">Observaciones para la semana (las ven los estudiantes del grupo).</small>
            </div>
            <div className="tabs">
              {data.groups.map((group) => (
                <button key={group.id} type="button" className={group.id === activeGroupId ? 'on' : ''} onClick={() => setNoteGroupId(group.id)}>
                  {group.nombre}
                </button>
              ))}
            </div>
          </div>
          <div className="sched-note-body">
            <textarea
              rows="4"
              maxLength={500}
              aria-label="Notas generales del grupo"
              disabled={!canEditNote}
              value={notes[activeGroupId] ?? ''}
              placeholder={canEditNote ? 'Escribe una nota para el grupo…' : 'Asigna al menos un bloque de este grupo para añadir notas.'}
              onChange={(event) => setNoteEdits((current) => ({ ...current, [activeGroupId]: event.target.value }))}
            />
          </div>
        </div>
      )}

      {editingCell && (
        <AssignmentModal
          cell={editingCell}
          weekLabel={weekLabel}
          onSave={(value) => updateCell(editingCell.key, value)}
          onClear={() => updateCell(editingCell.key, CLEARED_CELL)}
          onClose={() => setEditingKey(null)}
        />
      )}
    </>
  );
}