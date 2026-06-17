import React, { ReactNode, useEffect } from 'react';
import { X } from 'lucide-react';

interface BaseModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: () => void;
  title: string;
  cancelText?: string;
  saveText?: string;
  saving?: boolean;
  noBlur?: boolean;
  children: ReactNode;
}

export function BaseModal({
  isOpen,
  onClose,
  onSave,
  title,
  cancelText = 'Cancelar',
  saveText = 'Guardar cambios',
  saving = false,
  noBlur = false,
  children,
}: BaseModalProps) {
  useEffect(() => {
    if (!isOpen) return;
    const handler = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 animate-fade-in"
      style={{ backgroundColor: noBlur ? 'rgba(0,0,0,0.25)' : 'rgba(0,0,0,0.45)', backdropFilter: noBlur ? 'none' : 'blur(4px)' }}
      onClick={onClose}
    >
      <div
        className="relative flex flex-col bg-white rounded-2xl shadow-2xl animate-scale-in"
        style={{ width: '510px', minHeight: '410px' }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-8 pt-7 pb-1">
          <h2 className="text-xl font-extrabold text-secundario">{title}</h2>
          <button
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-gris30
                       transition-all duration-150 hover:bg-gris10 hover:text-secundario"
            aria-label="Cerrar"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Divider */}
        <div className="mx-8 mt-4 h-px bg-gris10" />

        {/* Body */}
        <div className="px-8 py-6 flex flex-col gap-4 flex-1">
          {children}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-3 px-8 pb-7 pt-2">
          <button
            onClick={onClose}
            disabled={saving}
            className="h-[42px] min-w-[120px] rounded-xl border-2 border-gris10 px-5
                       text-sm font-semibold text-secundario
                       transition-all duration-150 hover:bg-gris10 hover:border-gris30
                       active:scale-[0.97] disabled:opacity-40"
          >
            {cancelText}
          </button>
          <button
            onClick={onSave}
            disabled={saving}
            className="h-[42px] min-w-[160px] rounded-xl bg-primario px-5
                       text-sm font-semibold text-white
                       transition-all duration-150
                       hover:brightness-110 hover:shadow-lg hover:shadow-primario/25 hover:-translate-y-px
                       active:scale-[0.97] active:shadow-none
                       disabled:opacity-50 disabled:translate-y-0 disabled:shadow-none
                       flex items-center justify-center gap-2"
          >
            {saving && (
              <div className="h-4 w-4 rounded-full border-2 border-white/30 border-t-white animate-spin" />
            )}
            {saveText}
          </button>
        </div>
      </div>
    </div>
  );
}
