export default function FormField({ label, htmlFor, required = false, hint, wide = false, children }) {
  const hintId = hint && htmlFor ? `${htmlFor}-hint` : undefined;
  return (
    <div className={`field${wide ? ' wide' : ''}`}>
      <label htmlFor={htmlFor}>
        {label}
        {required && <span className="req"> *</span>}
      </label>
      {children}
      {hint && <small id={hintId}>{hint}</small>}
    </div>
  );
}