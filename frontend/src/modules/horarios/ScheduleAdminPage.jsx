import { useEffect, useState } from 'react';
import ScheduleBlockModal from './ScheduleBlockModal';
import ConfirmModal from '../../components/ConfirmModal';
import EmptyState from '../../components/EmptyState';
import PageHeader from '../../components/PageHeader';
import ScheduleBaseGrid from '../../components/ScheduleBaseGrid';
import { useToast } from '../../components/ToastProvider';
import { useAsyncData } from '../../hooks/useAsyncData';
import { useDbVersion } from '../../hooks/useDbVersion';
import { canManageSchedule } from '../../services/permissions';
import {
  getGroupSchedule,
  getTeacherSchedule,
  listScheduleGroups,
  listScheduleTeachers,
  saveTeacherSchedule,
} from '../../services/scheduleService';
import { useAuth } from '../auth/AuthContext';

const VIEWS = [
  { id: 'teacher', label: 'Por docente' },
  { id: 'group', label: 'Por grupo' },
];

const sameSlot = (a, b) => a.dayOfWeek === b.dayOfWeek && a.blockNumber === b.blockNumber;

// Base schedule (ScheduleBlock): who teaches which group and subject in each block of the week.
// ADMIN edits it; SuperAdmin only views it (see canManageSchedule).
export default function ScheduleAdminPage() {
  const version = useDbVersion();
  const { user } = useAuth();
  const showToast = useToast();
  const canEdit = canManageSchedule(user);

  const [view, setView] = useState('teacher');
  const [teacherId, setTeacherId] = useState(null);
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

  useEffect(() => {
    if (teacherData.error && teacherData.data) showToast(teacherData.error);
  }, [teacherData.error, teacherData.data, showToast]);

  const isTeacherView = view === 'teacher';
  const schedule = teacherData.data;
  const blocks = draft ?? schedule?.blocks ?? [];
  const isDirty = draft !== null;

  const busyGroups = {};
  if (editingSlot && schedule) {
    schedule.groupBusy
      .filter((item) => sameSlot(item, editingSlot))
      .forEach((item) => { busyGroups[item.groupId] = item.teacherName; });
  }
  const editingBlock = editingSlot ? blocks.find((block) => sameSlot(block, editingSlot)) : null;

  const teacherCells = blocks.map((block) => ({
    dayOfWeek: block.dayOfWeek,
    blockNumber: block.blockNumber,
    title: block.groupName,
    subtitle: block.subjectName,
    subjectId: block.subjectId,
  }));
  const groupCells = (groupData.data?.blocks ?? []).map((block) => ({
    dayOfWeek: block.dayOfWeek,
    blockNumber: block.blockNumber,
    title: block.subjectName,
    subtitle: block.teacherName,
    subjectId: block.subjectId,
  }));

  // Runs `action` right away, or after the admin confirms discarding unsaved changes.
  const guard = (action) => (isDirty ? setPendingChange(() => action) : action());
  const discardAndContinue = () => {
    setDraft(null);
    pendingChange?.();
    setPendingChange(null);
  };

  const applySlot = (values) => {
    const rest = blocks.filter((block) => !sameSlot(block, editingSlot));
    const names = {
      groupName: schedule.groups.find((group) => group.id === values.groupId)?.name ?? '',
      subjectName: schedule.subjects.find((subject) => subject.id === values.subjectId)?.name ?? '',
    };
    setDraft([...rest, { ...editingSlot, ...values, ...names }]);
    setEditingSlot(null);
  };

  const clearSlot = () => {
    setDraft(blocks.filter((block) => !sameSlot(block, editingSlot)));
    setEditingSlot(null);
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const payload = blocks.map(({ dayOfWeek, blockNumber, groupId: gId, subjectId }) => ({
        dayOfWeek, blockNumber, groupId: gId, subjectId,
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

  const renderSelect = () => {
    const isTeacher = isTeacherView;
    const items = (isTeacher ? teachers.data : groups.data) ?? [];
    const label = isTeacher ? 'Docente' : 'Grupo';
    return (
      <div className="sched-pick">
        <label htmlFor="schedule-owner" className="muted">{label}:</label>
        <select
          id="schedule-owner"
          value={isTeacher ? activeTeacherId ?? '' : activeGroupId ?? ''}
          onChange={(event) => {
            const next = Number(event.target.value);
            if (isTeacher) guard(() => setTeacherId(next));
            else setGroupId(next);
          }}
        >
          {items.map((item) => (
            <option key={item.id} value={item.id}>{item.name} ({item.blocksCount} {item.blocksCount === 1 ? 'bloque' : 'bloques'})</option>
          ))}
        </select>
      </div>
    );
  };

  const loading = teachers.loading || groups.loading;
  const hasOwners = isTeacherView ? Boolean(teachers.data?.length) : Boolean(groups.data?.length);

  return (
    <>
      <PageHeader
        title="Horario base"
        description={
          canEdit
            ? 'Define en qué bloque da clase cada docente, con qué grupo y qué asignatura. Los docentes y estudiantes ven este horario en su agenda.'
            : 'Consulta el horario base de la escuela. Solo la administración puede modificarlo.'
        }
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
          {hasOwners && renderSelect()}
        </div>

        {loading && !hasOwners ? (
          <EmptyState title="Cargando horario…" />
        ) : !hasOwners ? (
          <EmptyState title={isTeacherView ? 'No hay docentes activos' : 'No hay grupos activos'}>
            Crea y activa {isTeacherView ? 'docentes' : 'grupos'} para poder armar el horario.
          </EmptyState>
        ) : isTeacherView ? (
          <>
            <ScheduleBaseGrid cells={teacherCells} onSelect={canEdit ? (dayOfWeek, blockNumber) => setEditingSlot({ dayOfWeek, blockNumber }) : undefined} />
            {canEdit && (
              <div className="sched-foot">
                <span className={`status-pill ${isDirty ? 'warn' : 'ok'}`}><i />{isDirty ? 'Cambios sin guardar' : 'Horario guardado'}</span>
                <button type="button" className="btn ghost" disabled={!isDirty || saving} onClick={() => setDraft(null)}>Descartar cambios</button>
                <button type="button" className="btn primary" disabled={!isDirty || saving} onClick={handleSave}>
                  {saving ? 'Guardando…' : 'Guardar horario'}
                </button>
              </div>
            )}
          </>
        ) : (
          <ScheduleBaseGrid cells={groupCells} emptyLabel="Sin clase" />
        )}
      </div>

      {editingSlot && schedule && (
        <ScheduleBlockModal
          key={`${editingSlot.dayOfWeek}-${editingSlot.blockNumber}`}
          slot={{ ...editingSlot, groupId: editingBlock?.groupId, subjectId: editingBlock?.subjectId }}
          teacherName={schedule.teacher.name}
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
