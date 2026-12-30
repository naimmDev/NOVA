import { useEffect, useState } from 'react';
import ScheduleBlockModal from './ScheduleBlockModal';
import ConfirmModal from '../../components/ConfirmModal';
import EmptyState from '../../components/EmptyState';
import PageHeader from '../../components/PageHeader';
import ScheduleBaseGrid from '../../components/ScheduleBaseGrid';
import { useToast } from '../../components/ToastProvider';
import { useAsyncData } from '../../hooks/useAsyncData';
import { useDbVersion } from '../../hooks/useDbVersion';
import {
  getGroupSchedule,
  getTeacherSchedule,
  listScheduleGroups,
  listScheduleTeachers,
  saveTeacherSchedule,
} from '../../services/scheduleService';
import { clearPendingTeacherId, peekPendingTeacherId } from '../../utils/scheduleNavigation';
import { useAuth } from '../auth/AuthContext';
import SearchPicker from '../../components/SearchPicker';

const VIEWS = [
  { id: 'teacher', label: 'Por docente' },
  { id: 'group', label: 'Por grupo' },
];

const sameSlot = (a, b) => a.dayOfWeek === b.dayOfWeek && a.blockNumber === b.blockNumber;
const getPersonName = (person) => `${person.firstName} ${person.lastName}`;

function LoadError({ message, onRetry }) {
  return (
    <div className="empty">
      <b>{message}</b>
      <button type="button" className="btn ghost sm" onClick={onRetry}>Reintentar</button>
    </div>
  );
}

// Base schedule (ScheduleBlock): who teaches which group and subject in each block of the week. ADMIN only.
export default function ScheduleAdminPage() {
  const version = useDbVersion();
  const { user } = useAuth();
  const showToast = useToast();

  const [view, setView] = useState('teacher');
  // A teacher can be preselected from "Ver/Editar horario" in the Teachers list.
  const [teacherId, setTeacherId] = useState(peekPendingTeacherId);
  const [groupId, setGroupId] = useState(null);
  const [draft, setDraft] = useState(null); // null = no unsaved changes
  const [editingSlot, setEditingSlot] = useState(null);
  const [pendingChange, setPendingChange] = useState(null); // action waiting for "discard changes?"
  const [saving, setSaving] = useState(false);

  const teachers = useAsyncData(listScheduleTeachers, [version]);
  const groups = useAsyncData(listScheduleGroups, [version]);
  const activeTeacherId = teachers.data?.some((item) => item.id === teacherId) ? teacherId : teachers.data?.[0]?.id ?? null;
  const activeGroupId = groups.data?.some((item) => item.id === groupId) ? groupId : groups.data?.[0]?.id ?? null;

  const teacherData = useAsyncData(
    () => (activeTeacherId ? getTeacherSchedule(activeTeacherId) : null),
    [activeTeacherId, version],
  );
  const groupData = useAsyncData(
    () => (activeGroupId ? getGroupSchedule(activeGroupId) : null),
    [activeGroupId, version],
  );
  // useAsyncData keeps the previous data while loading, so make sure it belongs to the selected item.
  const schedule = teacherData.data?.teacher.id === activeTeacherId ? teacherData.data : null;
  const groupSchedule = groupData.data?.group.id === activeGroupId ? groupData.data : null;

  useEffect(() => {
    clearPendingTeacherId();
  }, []);

  // Never carry unsaved changes (or an open modal) over to another teacher,
  // e.g. when the teacher being edited gets deactivated and the selection falls back to another one.
  useEffect(() => {
    setDraft(null);
    setEditingSlot(null);
  }, [activeTeacherId]);

  useEffect(() => {
    if (teacherData.error && schedule) showToast(teacherData.error);
  }, [teacherData.error, schedule, showToast]);

  useEffect(() => {
    if (groupData.error && groupSchedule) showToast(groupData.error);
  }, [groupData.error, groupSchedule, showToast]);

  const isTeacherView = view === 'teacher';
  const blocks = draft ?? schedule?.blocks ?? [];
  const isDirty = draft !== null;

  const busyGroups = {};
  if (editingSlot && schedule) {
    schedule.groupBusy
      .filter((item) => sameSlot(item, editingSlot))
      .forEach((item) => { busyGroups[item.groupId] = getPersonName(item.teacher); });
  }
  const editingBlock = editingSlot ? blocks.find((block) => sameSlot(block, editingSlot)) : null;

  const teacherCells = blocks.map((block) => ({
    dayOfWeek: block.dayOfWeek,
    blockNumber: block.blockNumber,
    badge: block.group.name,
    body: block.subject.name,
  }));
  const groupCells = (groupSchedule?.blocks ?? []).map((block) => ({
    dayOfWeek: block.dayOfWeek,
    blockNumber: block.blockNumber,
    badge: block.subject.name,
    body: getPersonName(block.teacher),
  }));

  // Runs `action` right away, or after the admin confirms discarding unsaved changes.
  const guard = (action) => (isDirty ? setPendingChange(() => action) : action());
  const discardAndContinue = () => {
    setDraft(null);
    pendingChange?.();
    setPendingChange(null);
  };

  const applySlot = ({ groupId: newGroupId, subjectId }) => {
    const rest = blocks.filter((block) => !sameSlot(block, editingSlot));
    setDraft([
      ...rest,
      {
        dayOfWeek: editingSlot.dayOfWeek,
        blockNumber: editingSlot.blockNumber,
        group: schedule.groups.find((group) => group.id === newGroupId),
        subject: schedule.subjects.find((subject) => subject.id === subjectId),
      },
    ]);
    setEditingSlot(null);
  };

  const clearSlot = () => {
    setDraft(blocks.filter((block) => !sameSlot(block, editingSlot)));
    setEditingSlot(null);
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const payload = blocks.map((block) => ({
        dayOfWeek: block.dayOfWeek,
        blockNumber: block.blockNumber,
        groupId: block.group.id,
        subjectId: block.subject.id,
      }));
      const result = await saveTeacherSchedule(user, activeTeacherId, payload);
      if (result?.error) {
        showToast(result.error);
      } else {
        setDraft(null);
        showToast('Horario guardado');
      }
    } catch {
      showToast('No se pudo guardar el horario. Intenta de nuevo.');
    } finally {
      setSaving(false);
    }
  };

  const owners = isTeacherView ? teachers : groups;
  const current = isTeacherView ? teacherData : groupData;
  const currentSchedule = isTeacherView ? schedule : groupSchedule;

  const renderSelect = () => (
    <div className="sched-pick">
      <span className="muted">{isTeacherView ? 'Docente' : 'Grupo'}:</span>
      <SearchPicker
        key={view}
        value={isTeacherView ? activeTeacherId : activeGroupId}
        placeholder={isTeacherView ? 'Nombre, cédula o código' : 'Grado o grupo, ej. 10'}
        options={owners.data.map((item) => ({
          id: item.id,
          label: `${item.name} (${item.blocksCount} ${item.blocksCount === 1 ? 'bloque' : 'bloques'})`,
          searchText: `${item.name} ${item.code ?? ''} ${item.nationalId ?? ''}`,
        }))}
        onChange={(next) => (isTeacherView ? guard(() => setTeacherId(next)) : setGroupId(next))}
      />
    </div>
  );

  const renderBody = () => {
    if (owners.error && !owners.data) return <LoadError message={owners.error} onRetry={owners.reload} />;
    if (!owners.data) return <EmptyState title="Cargando horario…" />;
    if (!owners.data.length) {
      return (
        <EmptyState title={isTeacherView ? 'No hay docentes activos' : 'No hay grupos activos'}>
          Crea y activa {isTeacherView ? 'docentes' : 'grupos'} para poder armar el horario.
        </EmptyState>
      );
    }
    if (current.error && !currentSchedule) return <LoadError message={current.error} onRetry={current.reload} />;
    if (!currentSchedule) return <EmptyState title="Cargando horario…" />;

    if (!isTeacherView) return <ScheduleBaseGrid cells={groupCells} emptyLabel="Sin clase" />;
    return (
      <>
        <ScheduleBaseGrid cells={teacherCells} onSelect={(dayOfWeek, blockNumber) => setEditingSlot({ dayOfWeek, blockNumber })} />
        <div className="sched-foot">
          <button type="button" className="btn ghost" disabled={!isDirty || saving} onClick={() => setDraft(null)}>Descartar cambios</button>
          <button type="button" className="btn primary" disabled={!isDirty || saving} onClick={handleSave}>
            {saving ? 'Guardando…' : 'Guardar horario'}
          </button>
        </div>
      </>
    );
  };

  return (
    <>
      <PageHeader
        title="Horario base"
        description="Define en qué bloque da clase cada docente, con qué grupo y qué asignatura. Los docentes y estudiantes ven este horario en su agenda."
      />

      <div className="card">
        <div className="toolbar">
          <div className="tabs" role="tablist" aria-label="Vista del horario">
            {VIEWS.map((item) => (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={view === item.id}
                className={view === item.id ? 'on' : ''}
                onClick={() => (item.id === 'group' ? guard(() => setView('group')) : setView('teacher'))}
              >
                {item.label}
              </button>
            ))}
          </div>
          {owners.data?.length ? renderSelect() : null}
        </div>
        {owners.data?.length ? (
          <div className="sched-subbar">
            <p className="sched-hint-text">
              {isTeacherView
                ? 'Haz clic en cualquier celda para asignar Grupo + Materia o dejarla libre.'
                : 'Vista de solo lectura con el horario base del grupo seleccionado.'}
            </p>
            {isTeacherView && schedule && (
              <span className={`status-pill sched-status ${isDirty ? 'warn' : 'ok'}`}>
                <i />
                {isDirty ? 'Cambios sin guardar' : 'Horario guardado'}
              </span>
            )}
          </div>
        ) : null}
        {renderBody()}
      </div>

      {editingSlot && schedule && (
        <ScheduleBlockModal
          key={`${editingSlot.dayOfWeek}-${editingSlot.blockNumber}`}
          slot={{ ...editingSlot, groupId: editingBlock?.group.id, subjectId: editingBlock?.subject.id }}
          teacherName={getPersonName(schedule.teacher)}
          groups={schedule.groups}
          subjects={schedule.subjects}
          busyGroups={busyGroups}
          onSave={applySlot}
          onClear={clearSlot}
          onClose={() => setEditingSlot(null)}
        />
      )}

      {pendingChange && (
        <ConfirmModal title="Cambios sin guardar" confirmLabel="Descartar" onConfirm={discardAndContinue} onClose={() => setPendingChange(null)}>
          <p>Tienes cambios sin guardar en este horario. Si continúas, se perderán.</p>
        </ConfirmModal>
      )}
    </>
  );
}
