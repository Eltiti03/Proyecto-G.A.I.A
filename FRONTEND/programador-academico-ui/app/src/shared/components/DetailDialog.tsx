import React, { useEffect } from 'react';
import { X } from 'lucide-react';

export interface DetailField {
  label: string;
  value: React.ReactNode;
  full?: boolean;   // ocupa toda la fila (ej: observación)
}

interface DetailDialogProps {
  isOpen: boolean;
  title: string;
  subtitle?: string;
  fields: DetailField[];
  onClose: () => void;
}

/** Diálogo de solo lectura con todos los campos de un registro. */
export function DetailDialog({ isOpen, title, subtitle, fields, onClose }: DetailDialogProps) {
  useEffect(() => {
    if (!isOpen) return;
    const h = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', h);
    return () => document.removeEventListener('keydown', h);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 animate-fade-in"
      style={{ backgroundColor: 'rgba(0,0,0,0.45)', backdropFilter: 'blur(4px)' }}
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-[480px] overflow-hidden rounded-2xl bg-white shadow-2xl animate-scale-in"
        onClick={e => e.stopPropagation()}
      >
        <div className="flex items-start justify-between px-6 pt-5 pb-3">
          <div className="min-w-0">
            <h2 className="text-lg font-extrabold text-secundario truncate">{title}</h2>
            {subtitle && <p className="text-sm font-medium text-gris50 truncate">{subtitle}</p>}
          </div>
          <button
            onClick={onClose}
            className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg text-gris30 hover:bg-gris10 hover:text-secundario transition-all"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="mx-6 h-px bg-gris10" />
        <div className="grid grid-cols-2 gap-x-4 gap-y-4 px-6 py-5">
          {fields.map((f, i) => (
            <div key={i} className={`flex flex-col gap-1 ${f.full ? 'col-span-2' : ''}`}>
              <span className="text-[11px] font-bold uppercase tracking-wide text-gris30">{f.label}</span>
              <span className="text-sm font-semibold text-secundario break-words">{f.value ?? '—'}</span>
            </div>
          ))}
        </div>
        <div className="flex items-center justify-end px-6 pb-5">
          <button
            onClick={onClose}
            className="h-[40px] min-w-[110px] rounded-xl bg-primario px-4 text-sm font-semibold text-white hover:brightness-110 transition-all active:scale-[0.97]"
          >
            Cerrar
          </button>
        </div>
      </div>
    </div>
  );
}
