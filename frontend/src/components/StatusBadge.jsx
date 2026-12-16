import { useState } from 'react';
import ConfirmModal from './ConfirmModal';

export default function StatusBadge({
  label,
  tone,
  onToggle,
  actionLabel = 'Clic para cambiar el estado',
  confirmTitle,
  confirmMessage,
}) {
  const [confirmOpen, setConfirmOpen] = useState(false);
  const className = `badge ${tone}`;
  if (!onToggle) return <span className={className}>{label}</span>;

  const handleClick = () => {
    if (confirmMessage) setConfirmOpen(true);
    else onToggle();
  };

  return (
    <>
      <button
        type="button"
        className={`${className} tgl`}
        onClick={handleClick}
        title={actionLabel}
        aria-label={`${label}. ${actionLabel}`}
      >
        {label}
      </button>
      {confirmOpen && (
        <ConfirmModal
          title={confirmTitle ?? 'Confirmar cambio'}
          onConfirm={() => { setConfirmOpen(false); onToggle(); }}
          onClose={() => setConfirmOpen(false)}
        >
          <p>{confirmMessage}</p>
        </ConfirmModal>
      )}
    </>
  );
}

export function ActiveStatusBadge({ active, onToggle, confirmMessage }) {
  return (
    <StatusBadge
      tone={active ? 'ok' : 'off'}
      label={active ? 'Activo' : 'Inactivo'}
      actionLabel={active ? 'Clic para desactivar' : 'Clic para activar'}
      confirmTitle="Desactivar registro"
      confirmMessage={active ? confirmMessage : undefined}
      onToggle={onToggle}
    />
  );
}