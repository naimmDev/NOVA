import { useEffect, useRef, useState } from 'react';
import SearchBox from './SearchBox';
import { normalizeText } from '../utils/formatters';

// options: [{ id, label, searchText }]
export default function SearchPicker({ options, value, onChange, placeholder }) {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState('');
  const rootRef = useRef(null);
  const selected = options.find((option) => option.id === value);
  const matches = options.filter((option) => normalizeText(option.searchText).includes(normalizeText(query)));

  useEffect(() => {
    if (!isOpen) return undefined;
    const close = (event) => {
      if (event.key === 'Escape' || (event.type === 'pointerdown' && !rootRef.current.contains(event.target))) {
        setIsOpen(false);
      }
    };
    document.addEventListener('pointerdown', close);
    document.addEventListener('keydown', close);
    return () => {
      document.removeEventListener('pointerdown', close);
      document.removeEventListener('keydown', close);
    };
  }, [isOpen]);

  const toggle = () => {
    setQuery('');
    setIsOpen((open) => !open);
  };

  const select = (id) => {
    setIsOpen(false);
    onChange(id);
  };

  return (
    <div className="picker" ref={rootRef}>
      <button type="button" className="btn ghost" aria-expanded={isOpen} onClick={toggle}>
        {selected?.label ?? 'Seleccionar'} ▾
      </button>
      {isOpen && (
        <div className="picker-panel">
          <SearchBox value={query} onChange={setQuery} placeholder={placeholder} />
          <div className="picker-list">
            {matches.map((option) => (
              <button key={option.id} type="button" className={`convo${option.id === value ? ' on' : ''}`}
                onClick={() => select(option.id)}>
                {option.label}
              </button>
            ))}
            {!matches.length && <p className="muted">Sin resultados</p>}
          </div>
        </div>
      )}
    </div>
  );
}