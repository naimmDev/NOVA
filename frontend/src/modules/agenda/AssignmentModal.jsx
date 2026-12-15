import { useState } from 'react';
import FormField from '../../components/FormField';
import Modal from '../../components/Modal';
import { ACTIVITY_TYPES, WEEKDAYS } from '../../utils/formatters';

export default function AssignmentModal({ cell, weekLabel, onSave, onClear, onClose }) {
  const [tipo, setTipo] = useState(cell.tipo);
  const [detalle, setDetalle] = useState(cell.detalle);
  const day = WEEKDAYS.find((item) => item.id === cell.dia).label;

  const handleSubmit = (event) => {
    event.preventDefault();
    if (detalle.trim()) onSave({ tipo, detalle: detalle.trim() });
  };

  const footer = (
    <>
      <button type="button" className="sched-clear" onClick={onClear}>Limpiar celda</button>
      <button type="button" className="btn ghost" onClick={onClose}>Cancelar</button>
      <button type="submit" form="assignment-form" className="btn primary" disabled={!detalle.trim()}>Guardar</button>
    </>
  );

  return (
    <Modal title="Editar asignación" onClose={onClose} footer={footer}>
      <form id="assignment-form" onSubmit={handleSubmit} noValidate>
        <div className="chips">
          <span className="chip">{day} · Bloque {cell.bloque}</span>
          <span className="chip">{cell.group} · {cell.subject}</span>
        </div>
        <p className="muted sched-modal-week">Semana: {weekLabel}</p>
        <FormField label="Descripción de la asignación" htmlFor="assignment-detail">
          <textarea id="assignment-detail" rows="4" maxLength={200} autoFocus value={detalle}
            placeholder="Ej. Ejercicio de divisiones exactas (págs. 42-43)" onChange={(event) => setDetalle(event.target.value)} />
        </FormField>
        <FormField label="Categoría de color">
          <div className="cat-grid" role="radiogroup" aria-label="Categoría de color">
            {Object.entries(ACTIVITY_TYPES).map(([value, label]) => (
              <button key={value} type="button" role="radio" aria-checked={tipo === value}
                className={`cat t-${value}${tipo === value ? ' on' : ''}`} onClick={() => setTipo(value)}>
                <span className="sched-dot" />
                {label}
              </button>
            ))}
          </div>
        </FormField>
      </form>
    </Modal>
  );
}