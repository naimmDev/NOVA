import { useState } from 'react';
import FormField from '../../components/FormField';
import Modal from '../../components/Modal';
import { WEEKDAYS } from '../../utils/formatters';
import SearchPicker from '../../components/SearchPicker';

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
       <FormField label="Grupo" required>
  <SearchPicker value={groupId} onChange={setGroupId} placeholder="Buscar grupo"
    options={groups.map((g) => ({
      id: String(g.id),
      label: busyGroups[g.id] ? `${g.name} (ocupado: ${busyGroups[g.id]})` : g.name,
      searchText: g.name,
      disabled: Boolean(busyGroups[g.id]) && String(g.id) !== groupId,
    }))} />
</FormField>
<FormField label="Asignatura" required>
  <SearchPicker value={subjectId} onChange={setSubjectId} placeholder="Nombre de la materia"
    options={subjects.map((s) => ({ id: String(s.id), label: s.name, searchText: s.name }))} />
</FormField>
      </form>
    </Modal>
  );
}
