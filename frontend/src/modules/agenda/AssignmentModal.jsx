import { useState } from 'react';
import ConfirmModal from '../../components/ConfirmModal';
import FormField from '../../components/FormField';
import Modal from '../../components/Modal';
import { ACTIVITY_TYPES, WEEKDAYS, formatDate } from '../../utils/formatters';

export default function AssignmentModal({ cell, rangeLabel, canSpanTwo, onSave, onClear, onClose }) {
  const [activityType, setActivityType] = useState(cell.activityType ?? 'OTHER');
  const [description, setDescription] = useState(cell.description ?? '');
  const [spanTwo, setSpanTwo] = useState(cell.blockSpan === 2 && canSpanTwo);
  const [confirmDiscard, setConfirmDiscard] = useState(false);

  const dayObj = new Date(`${cell.date}T12:00:00`);
  const dayOfWeek = ((dayObj.getDay() + 6) % 7) + 1;
  const dayLabel = WEEKDAYS.find((item) => item.id === dayOfWeek)?.label ?? '';

  const handleClose = () => {
    const isDirty =
      description !== (cell.description ?? '') ||
      activityType !== (cell.activityType ?? 'OTHER') ||
      spanTwo !== (cell.blockSpan === 2 && canSpanTwo);
    if (isDirty) {
      setConfirmDiscard(true);
      return;
    }
    onClose();
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    if (!description.trim()) return;
    onSave({
      activityType,
      description: description.trim(),
      blockSpan: canSpanTwo && spanTwo ? 2 : 1,
    });
  };

  const footer = (
    <>
      <button type="button" className="sched-clear" onClick={onClear}>Limpiar celda</button>
      <button type="button" className="btn ghost" onClick={handleClose}>Cancelar</button>
      <button type="submit" form="assignment-form" className="btn primary" disabled={!description.trim()}>Guardar</button>
    </>
  );

  return (
    <>
      <Modal title="Editar asignación" onClose={handleClose} footer={footer}>
        <form id="assignment-form" onSubmit={handleSubmit} noValidate>
          <div className="chips">
            <span className="chip">{dayLabel} {formatDate(cell.date)} · Bloque {cell.blockNumber}</span>
            <span className="chip">{cell.groupName} · {cell.subjectName}</span>
          </div>
          <p className="muted sched-modal-week">Período: {rangeLabel}</p>
          <FormField label="Descripción de la asignación" htmlFor="assignment-detail" required>
            <textarea
              id="assignment-detail"
              rows="4"
              maxLength={500}
              autoFocus
              value={description}
              placeholder="Ej. Ejercicio de divisiones exactas (págs. 42-43)"
              onChange={(event) => setDescription(event.target.value)}
            />
          </FormField>
          {canSpanTwo && (
            <FormField label="Clase en bloque (2 horas seguidas)">
              <label className="chk">
                <input
                  type="checkbox"
                  checked={spanTwo}
                  onChange={(event) => setSpanTwo(event.target.checked)}
                />
                <span>Aplicar a ambos bloques seguidos (Bloques {cell.blockNumber} y {cell.blockNumber + 1})</span>
              </label>
            </FormField>
          )}
          <FormField label="Categoría de color">
            <div className="cat-grid" role="radiogroup" aria-label="Categoría de color">
              {Object.entries(ACTIVITY_TYPES).map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  role="radio"
                  aria-checked={activityType === value}
                  className={`cat t-${value}${activityType === value ? ' on' : ''}`}
                  onClick={() => setActivityType(value)}
                >
                  <span className="sched-dot" />
                  {label}
                </button>
              ))}
            </div>
          </FormField>
        </form>
      </Modal>
      {confirmDiscard && (
        <ConfirmModal
          title="Descartar cambios"
          confirmLabel="Descartar"
          onConfirm={onClose}
          onClose={() => setConfirmDiscard(false)}
        >
          <p>Tienes cambios sin guardar. ¿Quieres descartarlos?</p>
        </ConfirmModal>
      )}
    </>
  );
}