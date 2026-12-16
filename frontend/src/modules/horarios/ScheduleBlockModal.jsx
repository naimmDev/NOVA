import { useState } from 'react';
import FormField from '../../components/FormField';
import Modal from '../../components/Modal';
import { WEEKDAYS } from '../../utils/formatters';

// Modal to assign (or remove) the group and subject of one slot of a teacher's base schedule.
// `busyGroups` maps groupId -> name of the other teacher who already has that group in this slot.
export default function ScheduleBlockModal({ slot, teacherName, groups, subjects, busyGroups, onSave, onClear, onClose }) {
  const [groupId, setGroupId] = useState(slot.groupId ? String(slot.groupId) : '');
  const [subjectId, setSubjectId] = useState(
    slot.subjectId ? String(slot.subjectId) : subjects.length === 1 ? String(subjects[0].id) : '',
  );

  const dayLabel = WEEKDAYS.find((day) => day.id === slot.dayOfWeek)?.label ?? '';
  const canSave = Boolean(groupId && subjectId);

  const handleSubmit = (event) => {
    event.preventDefault();
    if (canSave) onSave({ groupId: Number(groupId), subjectId: Number(subjectId) });
  };

  const footer = (
    <>
      {slot.groupId && <button type="button" className="sched-clear" onClick={onClear}>Quitar clase</button>}
      <button type="button" className="btn ghost" onClick={onClose}>Cancelar</button>
      <button type="submit" form="schedule-block-form" className="btn primary" disabled={!canSave}>Aceptar</button>
    </>
  );

  return (
    <Modal title={slot.groupId ? 'Editar clase' : 'Asignar clase'} onClose={onClose} footer={footer}>
      <form id="schedule-block-form" onSubmit={handleSubmit} noValidate>
        <div className="chips">
          <span className="chip">{dayLabel} · Bloque {slot.blockNumber}</span>
          <span className="chip">{teacherName}</span>
        </div>
        {!groups.length || !subjects.length ? (
          <p className="alert" role="alert">
            Este docente no tiene grupos o asignaturas asignados. Asígnalos primero en la sección Docentes.
          </p>
        ) : null}
        <FormField label="Grupo" htmlFor="schedule-group" required>
          <select id="schedule-group" value={groupId} autoFocus onChange={(event) => setGroupId(event.target.value)}>
            <option value="">Selecciona un grupo</option>
            {groups.map((group) => {
              const busyWith = busyGroups[group.id];
              return (
                <option key={group.id} value={group.id} disabled={Boolean(busyWith) && String(group.id) !== groupId}>
                  {group.name}{busyWith ? ` — ocupado (${busyWith})` : ''}
                </option>
              );
            })}
          </select>
        </FormField>
        <FormField label="Asignatura" htmlFor="schedule-subject" required>
          <select id="schedule-subject" value={subjectId} onChange={(event) => setSubjectId(event.target.value)}>
            <option value="">Selecciona una asignatura</option>
            {subjects.map((subject) => (
              <option key={subject.id} value={subject.id}>{subject.name}</option>
            ))}
          </select>
        </FormField>
      </form>
    </Modal>
  );
}
