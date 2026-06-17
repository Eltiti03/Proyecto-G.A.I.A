import React, { useEffect } from 'react';
import { X, SlidersHorizontal } from 'lucide-react';

export interface FiltroGrupo {
  key: string;
  label: string;
  options: { value: string; label: string }[];   // sin contar "Todos"
}

interface FiltrosDialogProps {
  isOpen: boolean;
  grupos: FiltroGrupo[];
  values: Record<string, string>;     // key -> value ('' = todos)
  onChange: (key: string, value: string) => void;
  onClear: () => void;
  onClose: () => void;
}

/** Diálogo de filtros: una fila de chips por cada criterio. '' = todos. */
export function FiltrosDialog({ isOpen, grupos, values, onChange, onClear, onClose }: FiltrosDialogProps) {
  useEffect(() => {
    if (!isOpen) return;
    const h = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', h);
    return () => document.removeEventListener('keydown', h);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const chip = (key: string, value: string, label: string) => {
    const active = (values[key] ?? '') === value;
    return (
      <button
        key={`${key}-${value}`}
        onClick={() => onChange(key, value)}
        className={`rounded-lg px-3 py-1.5 text-xs font-bold transition-colors border ${
          active
            ? 'bg-primario text-white border-primario'
            : 'bg-white text-secundario border-gris10 hover:border-primario hover:text-primario'
        }`}
      >
        {label}
      </button>
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 animate-fade-in"
      style={{ backgroundColor: 'rgba(0,0,0,0.45)', backdropFilter: 'blur(4px)' }}
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-[520px] overflow-hidden rounded-2xl bg-white shadow-2xl animate-scale-in"
        onClick={e => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-6 pt-5 pb-3">
          <div className="flex items-center gap-2.5">
            <SlidersHorizontal className="h-5 w-5 text-primario" />
            <h2 className="text-lg font-extrabold text-secundario">Filtros</h2>
          </div>
          <button
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-gris30 hover:bg-gris10 hover:text-secundario transition-all"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="mx-6 h-px bg-gris10" />

        <div className="flex flex-col gap-5 px-6 py-5 max-h-[55vh] overflow-y-auto">
          {grupos.map(g => (
            <div key={g.key} className="flex flex-col gap-2">
              <span className="text-xs font-bold uppercase tracking-wide text-gris50">{g.label}</span>
              <div className="flex flex-wrap gap-2">
                {chip(g.key, '', 'Todos')}
                {g.options.map(o => chip(g.key, o.value, o.label))}
              </div>
            </div>
          ))}
        </div>

        <div className="flex items-center justify-between gap-3 px-6 pb-5">
          <button
            onClick={onClear}
            className="h-[40px] rounded-xl border-2 border-gris10 px-4 text-sm font-semibold text-secundario hover:bg-gris10 transition-all active:scale-[0.97]"
          >
            Limpiar filtros
          </button>
          <button
            onClick={onClose}
            className="h-[40px] min-w-[120px] rounded-xl bg-primario px-4 text-sm font-semibold text-white hover:brightness-110 transition-all active:scale-[0.97]"
          >
            Aplicar
          </button>
        </div>
      </div>
    </div>
  );
}
