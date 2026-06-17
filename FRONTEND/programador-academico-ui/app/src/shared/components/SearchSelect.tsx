import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Search, ChevronDown, Check, X } from 'lucide-react';

export interface SearchSelectOption {
  id: number;
  label: string;
  sublabel?: string;
  trailing?: React.ReactNode;   // badge a la derecha (ej: horas faltantes)
}

interface SearchSelectProps {
  value: number;                 // 0 = sin selección
  onChange: (id: number) => void;
  options: SearchSelectOption[];
  placeholder?: string;
  emptyOptionLabel?: string;     // opción "ninguno" (id 0). Si undefined, no se ofrece.
  disabled?: boolean;
  title?: string;                // título del diálogo
}

/**
 * Selector buscable. Muestra un botón con la selección actual; al abrir despliega
 * un diálogo con buscador arriba y lista alfabética. Reemplaza <select> cuando la
 * lista es larga y cuesta encontrar items.
 */
export function SearchSelect({
  value, onChange, options, placeholder = 'Seleccionar...',
  emptyOptionLabel, disabled, title = 'Buscar',
}: SearchSelectProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  const ordered = useMemo(
    () => [...options].sort((a, b) => a.label.localeCompare(b.label, 'es')),
    [options],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return ordered;
    return ordered.filter(o =>
      o.label.toLowerCase().includes(q) || (o.sublabel ?? '').toLowerCase().includes(q),
    );
  }, [ordered, query]);

  const selected = options.find(o => o.id === value) ?? null;

  useEffect(() => {
    if (!open) return;
    setQuery('');
    const t = setTimeout(() => inputRef.current?.focus(), 50);
    const h = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('keydown', h);
    return () => { clearTimeout(t); document.removeEventListener('keydown', h); };
  }, [open]);

  const pick = (id: number) => { onChange(id); setOpen(false); };

  return (
    <>
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen(true)}
        className={`flex h-[40px] w-full items-center justify-between rounded-lg border-2 border-[#D9D9D9] bg-white px-3 text-xs font-semibold text-secundario outline-none transition-colors focus:border-primario hover:border-gris50 disabled:cursor-not-allowed disabled:bg-gris10/40 disabled:text-gris50`}
      >
        <span className={`truncate ${selected ? 'text-secundario' : 'text-gris50'}`}>
          {selected ? selected.label : placeholder}
        </span>
        <span className="ml-2 flex flex-shrink-0 items-center gap-1.5">
          {selected?.trailing}
          <ChevronDown className="h-4 w-4 text-gris50" />
        </span>
      </button>

      {open && (
        <div
          className="fixed inset-0 z-[60] flex items-start justify-center p-4 pt-[12vh] animate-fade-in"
          style={{ backgroundColor: 'rgba(0,0,0,0.45)', backdropFilter: 'blur(4px)' }}
          onClick={() => setOpen(false)}
        >
          <div
            className="relative w-full max-w-[460px] overflow-hidden rounded-2xl bg-white shadow-2xl animate-scale-in"
            onClick={e => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 pt-4 pb-2">
              <h2 className="text-base font-extrabold text-secundario">{title}</h2>
              <button
                onClick={() => setOpen(false)}
                className="flex h-8 w-8 items-center justify-center rounded-lg text-gris30 hover:bg-gris10 hover:text-secundario transition-all"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="px-5 pb-3">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gris30" />
                <input
                  ref={inputRef}
                  value={query}
                  onChange={e => setQuery(e.target.value)}
                  placeholder="Buscar..."
                  className="w-full rounded-lg border-2 border-gris10 bg-blanco py-2.5 pl-10 pr-4 text-sm font-semibold outline-none focus:border-primario"
                />
              </div>
            </div>

            <ul className="max-h-[44vh] overflow-y-auto px-2 pb-3">
              {emptyOptionLabel !== undefined && !query.trim() && (
                <li>
                  <button
                    onClick={() => pick(0)}
                    className="flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-sm font-medium text-gris50 hover:bg-gris10 transition-colors"
                  >
                    {emptyOptionLabel}
                    {value === 0 && <Check className="h-4 w-4 text-primario" />}
                  </button>
                </li>
              )}
              {filtered.length === 0 ? (
                <li className="px-3 py-6 text-center text-sm font-medium text-gris30">Sin resultados</li>
              ) : (
                filtered.map(o => {
                  const active = o.id === value;
                  return (
                    <li key={o.id}>
                      <button
                        onClick={() => pick(o.id)}
                        className={`flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2.5 text-left transition-colors ${active ? 'bg-primario/10' : 'hover:bg-gris10'}`}
                      >
                        <span className="flex flex-col min-w-0">
                          <span className={`truncate text-sm font-semibold ${active ? 'text-primario' : 'text-secundario'}`}>{o.label}</span>
                          {o.sublabel && <span className="truncate text-xs font-medium text-gris50">{o.sublabel}</span>}
                        </span>
                        <span className="flex flex-shrink-0 items-center gap-1.5">
                          {o.trailing}
                          {active && <Check className="h-4 w-4 text-primario" />}
                        </span>
                      </button>
                    </li>
                  );
                })
              )}
            </ul>
          </div>
        </div>
      )}
    </>
  );
}
