export default function Chips({ items = [] }) {
  if (!items.length) return <span className="muted">—</span>;
  return (
    <div className="chips">
      {items.map((item, index) => (
        <span key={`${item}-${index}`} className="chip">{item}</span>
      ))}
    </div>
  );
}