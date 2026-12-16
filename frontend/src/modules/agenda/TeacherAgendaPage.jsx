import { useState } from 'react';
import AssignmentModal from './AssignmentModal';
import ConfirmModal from '../../components/ConfirmModal';
import EmptyState from '../../components/EmptyState';
import Icon from '../../components/Icon';
import PageHeader from '../../components/PageHeader';
import ScheduleGrid from '../../components/ScheduleGrid';
import { useToast } from '../../components/ToastProvider';
import { useAsyncData } from '../../hooks/useAsyncData';
import { useDbVersion } from '../../hooks/useDbVersion';
import { getPeriodDays, getTeacherWeek, saveTeacherWeek } from '../../services/agendaService';
import { BLOCK_COUNT, RECESS_AFTER_BLOCK, addDays, formatDate, getFullName, getWeekStart } from '../../utils/formatters';
import { useAuth } from '../auth/AuthContext';

const STATUS_BADGES = {
  PUBLISHED: { label: 'Publicada', className: 'ok' },
  DRAFT: { label: 'Borrador guardado', className: 'off' },
  NEW: { label: 'Sin publicar', className: 'off' },
};
const UNSAVED_BADGE = { label: 'Cambios sin guardar', className: 'warn' };
const CLEARED_CELL = { activityType: 'OTHER', description: '', blockSpan: 1 };

export default function TeacherAgendaPage() {
  const version = useDbVersion();
  const { user } = useAuth();
  const showToast = useToast();
  const [startDate, setStartDate] = useState(() => getWeekStart());
  const [period, setPeriod] = useState('WEEKLY');
  const [edits, setEdits] = useState({}); // "YYYY-MM-DD-blockNumber" -> { activityType, description, blockSpan }
  const [noteEdits, setNoteEdits] = useState({}); // groupId -> note string
  const [noteGroupId, setNoteGroupId] = useState(null);
  const [editingKey, setEditingKey] = useState(null);
  const [confirmUnpublish, setConfirmUnpublish] = useState(false);
  const [saving, setSaving] = useState(false);

  const { data, loading, error, reload } = useAsyncData(
    () => getTeacherWeek(user.id, startDate, period),
    [user.id, startDate, period, version],
  );

  const endDate = data?.agenda.endDate ?? addDays(startDate, period === 'BIWEEKLY' ? 11 : 4);
  const rangeLabel = `${formatDate(startDate)} – ${formatDate(endDate)}`;
  const stepDays = period === 'BIWEEKLY' ? 14 : 7;
  const isDirty = Object.keys(edits).length > 0 || Object.keys(noteEdits).length > 0;

  // Build full editable cells matrix from teacher's scheduleBlocks x days of the period
  const storedByKey = new Map((data?.cells ?? []).map((cell) => [`${cell.date}-${cell.blockNumber}`, cell]));
  const periodDays = getPeriodDays(startDate, period);
  const cells = periodDays.flatMap((day) =>
    (data?.scheduleBlocks ?? [])
      .filter((slot) => slot.dayOfWeek === day.dayOfWeek)
      .map((slot) => {
        const key = `${day.date}-${slot.blockNumber}`;
        const saved = storedByKey.get(key);
        const edit = edits[key];
        return {
          key,
          date: day.date,
          dayOfWeek: day.dayOfWeek,
          blockNumber: slot.blockNumber,
          blockSpan: edit?.blockSpan ?? saved?.blockSpan ?? 1,
          groupId: slot.group?.id,
          groupName: slot.group?.name ?? '',
          subjectId: slot.subject?.id,
          subjectName: slot.subject?.name ?? 'Asignatura',
          activityType: edit?.activityType ?? saved?.activityType ?? 'OTHER',
          description: edit?.description ?? saved?.description ?? '',
        };
      }),
  );

  const notesMap = Object.fromEntries((data?.notes ?? []).map((item) => [item.groupId, item.note]));
  const notes = { ...notesMap, ...noteEdits };
  const activeGroupId = data?.groups.some((g) => g.id === noteGroupId) ? noteGroupId : data?.groups[0]?.id;
  const isLocked = Boolean(data?.agenda.isLocked);
  const canEditNote = Boolean(data && !isLocked && activeGroupId);
  const editingCell = cells.find((cell) => cell.key === editingKey);

  const canSpanTwoFor = (cell) => {
    if (!cell || cell.blockNumber >= BLOCK_COUNT || cell.blockNumber === RECESS_AFTER_BLOCK) return false;
    const nextCell = cells.find((item) => item.date === cell.date && item.blockNumber === cell.blockNumber + 1);
    return Boolean(nextCell && nextCell.groupId === cell.groupId && nextCell.subjectId === cell.subjectId);
  };

  const agendaStatus = !data?.agenda.id ? 'NEW' : data.agenda.isPublished ? 'PUBLISHED' : 'DRAFT';
  const badge = isDirty ? UNSAVED_BADGE : STATUS_BADGES[agendaStatus];
  const banner = !isLocked
    ? {
        title: `Edición abierta · tope lunes ${formatDate(data?.agenda.editDeadline)}`,
        text: 'Después de esa fecha la agenda queda en solo lectura.',
      }
    : {
        title: `Tope de edición vencido (${formatDate(data?.agenda.editDeadline)}) · Solo lectura`,
        text: 'Esta agenda ya no admite modificaciones para evitar cambios imprevistos.',
      };

  const gridCells = cells.map((cell) => ({
    key: cell.key,
    date: cell.date,
    blockNumber: cell.blockNumber,
    blockSpan: cell.blockSpan,
    activityType: cell.activityType,
    subjectName: `${cell.groupName} · ${cell.subjectName}`,
    description: cell.description || 'Sin asignación',
    teacherName: '',
  }));

  const hasContent = cells.some((cell) => cell.description.trim()) || Object.values(notes).some((text) => String(text ?? '').trim());
  const canSaveDraft = Boolean(data) && !isLocked && !saving && isDirty && !data.agenda.isPublished;
  const canPublish = Boolean(data) && !isLocked && !saving && hasContent && (isDirty || !data.agenda.isPublished);
  const canUnpublish = Boolean(data?.agenda.isPublished) && !isLocked && !saving;

  const moveRange = (nextStart) => {
    if (isDirty) {
      showToast('Guarda o publica los cambios antes de cambiar de fecha.');
      return;
    }
    setStartDate(nextStart);
  };

  const switchPeriod = (nextPeriod) => {
    if (nextPeriod === period) return;
    if (isDirty) {
      showToast('Guarda o publica los cambios antes de cambiar de período.');
      return;
    }
    setPeriod(nextPeriod);
  };

  const updateCell = (targetCell, value) => {
    setEdits((current) => {
      const next = { ...current, [targetCell.key]: value };
      if (value.blockSpan === 2) {
        const coveredKey = `${targetCell.date}-${targetCell.blockNumber + 1}`;
        next[coveredKey] = CLEARED_CELL;
      }
      return next;
    });
    setEditingKey(null);
  };

  const persistWeek = async (isPublished) => {
    if (saving || !data) return;
    setSaving(true);
    try {
      const payload = {
        period,
        startDate,
        endDate,
        isPublished,
        updatedAt: data.agenda.updatedAt,
        cells: cells
          .filter((cell) => cell.description.trim())
          .map((cell) => ({
            date: cell.date,
            blockNumber: cell.blockNumber,
            blockSpan: cell.blockSpan,
            groupId: cell.groupId,
            subjectId: cell.subjectId,
            activityType: cell.activityType,
            description: cell.description.trim(),
          })),
        notes: (data.groups ?? []).map((group) => ({
          groupId: group.id,
          note: String(notes[group.id] ?? '').trim(),
        })),
      };
      const result = await saveTeacherWeek(user, payload);
      if (result?.error) {
        showToast(result.error);
        return;
      }
      setEdits({});
      setNoteEdits({});
      setConfirmUnpublish(false);
      showToast(isPublished ? 'Semana publicada' : data.agenda.isPublished ? 'Publicación retirada' : 'Borrador guardado');
      reload();
    } catch {
      showToast('No se pudo guardar la agenda. Intenta de nuevo.');
    } finally {
      setSaving(false);
    }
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
  } else if (!data.scheduleBlocks.length) {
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
          startDate={startDate}
          period={period}
          cells={gridCells}
          emptyLabel="Hora libre"
          recessAfter={RECESS_AFTER_BLOCK}
          onSelect={!isLocked ? (date, blockNumber) => setEditingKey(`${date}-${blockNumber}`) : undefined}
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
            <div className="tabs">
              <button type="button" className={period === 'WEEKLY' ? 'on' : ''} aria-pressed={period === 'WEEKLY'} onClick={() => switchPeriod('WEEKLY')}>Semanal</button>
              <button type="button" className={period === 'BIWEEKLY' ? 'on' : ''} aria-pressed={period === 'BIWEEKLY'} onClick={() => switchPeriod('BIWEEKLY')}>Quincenal</button>
            </div>
            <div className="sched-nav">
              <button type="button" className="icon-btn" onClick={() => moveRange(addDays(startDate, -stepDays))} aria-label="Período anterior">
                <Icon name="back" />
              </button>
              <b aria-live="polite">{rangeLabel}</b>
              <button type="button" className="icon-btn" onClick={() => moveRange(addDays(startDate, stepDays))} aria-label="Período siguiente">
                <Icon name="next" />
              </button>
            </div>
            <button type="button" className="btn ghost sm" onClick={() => moveRange(getWeekStart())} disabled={startDate === getWeekStart()}>Hoy</button>
          </div>
          <div className="sched-actions">
            {canUnpublish && (
              <button type="button" className="btn ghost" onClick={() => setConfirmUnpublish(true)} disabled={saving}>
                Retirar semana
              </button>
            )}
            <button type="button" className="btn ghost" onClick={() => persistWeek(false)} disabled={!canSaveDraft}>
              {saving ? 'Guardando…' : 'Guardar borrador'}
            </button>
            <button type="button" className="btn primary" onClick={() => persistWeek(true)} disabled={!canPublish}>
              {saving ? 'Guardando…' : data?.agenda.isPublished ? 'Actualizar publicación' : 'Publicar semana'}
            </button>
          </div>
        </div>
        {content}
      </div>

      {data?.groups.length > 0 && (
        <div className="card sched-notes-card">
          <div className="toolbar">
            <div>
              <h3>Notas generales del grupo</h3>
              <small className="muted">Observaciones para el período (las ven los estudiantes del grupo).</small>
            </div>
            <div className="tabs">
              {data.groups.map((group) => (
                <button
                  key={group.id}
                  type="button"
                  className={group.id === activeGroupId ? 'on' : ''}
                  aria-pressed={group.id === activeGroupId}
                  onClick={() => setNoteGroupId(group.id)}
                >
                  {group.name}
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
              placeholder={canEditNote ? 'Escribe una nota para el grupo…' : 'La edición está cerrada para este período.'}
              onChange={(event) => setNoteEdits((current) => ({ ...current, [activeGroupId]: event.target.value }))}
            />
          </div>
        </div>
      )}

      {editingCell && (
        <AssignmentModal
          cell={editingCell}
          rangeLabel={rangeLabel}
          canSpanTwo={canSpanTwoFor(editingCell)}
          onSave={(value) => updateCell(editingCell, value)}
          onClear={() => updateCell(editingCell, CLEARED_CELL)}
          onClose={() => setEditingKey(null)}
        />
      )}

      {confirmUnpublish && (
        <ConfirmModal
          title="Retirar publicación"
          confirmLabel="Retirar semana"
          onConfirm={() => persistWeek(false)}
          onClose={() => setConfirmUnpublish(false)}
        >
          <p>¿Retirar la agenda de la vista de los estudiantes? Tus actividades y notas se conservarán como borrador.</p>
        </ConfirmModal>
      )}
    </>
  );
}