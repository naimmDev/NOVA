import { useState } from 'react';
import ConfirmModal from './ConfirmModal';
import FormField from './FormField';
import Modal from './Modal';

const isEmpty = (value) => {
  if (Array.isArray(value)) return value.length === 0;
  if (typeof value === 'string') return value.trim() === '';
  return value == null;
};

const snapshot = (data) =>
  JSON.stringify(data, (_key, value) => (Array.isArray(value) ? [...value].sort() : value));

export default function EntityFormModal({ title, fields, initialValues, isNew, submitLabel, onSubmit, onClose }) {
   const [initial] = useState(() => {
    const data = structuredClone(initialValues);
    if (isNew) fields.forEach((f) => { if (f.generate) data[f.key] = f.generate(); });
    return data;
  });
  const [values, setValues] = useState(initial);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [confirmDiscard, setConfirmDiscard] = useState(false);

  const isRequired = (field) => field.required === true || (field.required === 'create' && isNew);
  const setValue = (key, value) => setValues((current) => ({ ...current, [key]: value }));
  const toggleItem = (key, id) =>
    setValues((current) => ({
      ...current,
      [key]: current[key].includes(id) ? current[key].filter((item) => item !== id) : [...current[key], id],
    }));

  const handleClose = () => {
    const isDirty = snapshot(values) !== snapshot(initial);
    if (isDirty) {
      setConfirmDiscard(true);
      return;
    }
    onClose();
  };


  const handleSubmit = async (event) => {
    event.preventDefault();
    const missing = fields.find((field) => isRequired(field) && isEmpty(values[field.key]));
    if (missing) {
      setError(`Completa el campo «${missing.label}».`);
      return;
    }
        const invalid = fields.find((f) => f.pattern && !isEmpty(values[f.key]) && !f.pattern.test(values[f.key].trim()));
    if (invalid) {
      setError(invalid.patternError);
      return;
    }
    setSaving(true);
    const cleaned = Object.fromEntries(
      fields.map((field) => {
        const value = values[field.key];
        return [field.key, typeof value === 'string' && field.type !== 'password' ? value.trim() : value];
      }),
    );
    try {
      const result = await onSubmit(cleaned);
      if (result?.error) setError(result.error);
    } catch {
      setError('Ocurrió un error al guardar. Intenta de nuevo.');
    } finally {
      setSaving(false);
    }
  };

  const renderControl = (field) => {
    const id = `entity-${field.key}`;
    const value = values[field.key];

    if (field.type === 'textarea') {
      return (
        <textarea id={id} rows={field.rows ?? 4} maxLength={field.maxLength} value={value}
          onChange={(event) => setValue(field.key, event.target.value)} />
      );
    }
    if (field.type === 'select') {
      return (
        <select id={id} value={value} onChange={(event) => setValue(field.key, event.target.value)}>
          {Object.entries(field.options).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
        </select>
      );
    }
    if (field.type === 'checkbox') {
      return (
        <label className="switch">
          <input type="checkbox" checked={Boolean(value)} onChange={(event) => setValue(field.key, event.target.checked)} />
          <span className="track" />
          <span>{field.text}</span>
        </label>
      );
    }
    if (field.type === 'multi') {
      const options = typeof field.options === 'function' ? field.options(values) : field.options;
      return (
        <div className="checks" role="group" aria-label={field.label}>
          {options.length ? options.map((option) => (
            <label key={option.value} className="chk">
              <input type="checkbox" checked={value.includes(option.value)} onChange={() => toggleItem(field.key, option.value)} />
              <span>{option.label}</span>
            </label>
          )) : <span className="muted">Aún no hay opciones activas.</span>}
        </div>
      );
    }
        if (field.generate) {
      return (
        <div style={{ display: 'flex', gap: 8 }}>
          <input id={id} type="text" value={value} onChange={(e) => setValue(field.key, e.target.value)} />
          <button type="button" className="btn ghost sm" onClick={() => setValue(field.key, field.generate())}>Generar</button>
        </div>
      );
    }
    return (
      <input id={id} type={field.type ?? 'text'} value={value} maxLength={field.maxLength}
        autoComplete={field.type === 'password' ? 'new-password' : undefined}
        onChange={(event) => setValue(field.key, field.sanitize ? field.sanitize(event.target.value) : event.target.value)} />
    );
  };

  const footer = (
    <>
         <button type="button" className="btn ghost" onClick={handleClose}>Cancelar</button>
      <button type="submit" form="entity-form" className="btn primary" disabled={saving}>{submitLabel}</button>
    </>
  );

  return (
    <>
      <Modal title={title} onClose={handleClose} footer={footer}>
        <form id="entity-form" className="form-grid" onSubmit={handleSubmit} noValidate>
          {fields.map((field) => (
            <FormField
              key={field.key}
              label={field.label}
              htmlFor={field.type === 'multi' || field.type === 'checkbox' ? undefined : `entity-${field.key}`}
              required={isRequired(field)}
              hint={field.hint}
              wide={field.wide}
            >
              {renderControl(field)}
            </FormField>
          ))}
          {error && <div className="alert wide" role="alert">{error}</div>}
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