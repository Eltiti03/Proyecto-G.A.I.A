import React, { useEffect } from 'react';
import { AlertTriangle, CheckCircle, Info, X } from 'lucide-react';

// ── ConfirmDialog ─────────────────────────────────────────────────────────────

interface ConfirmDialogProps {
  isOpen: boolean;
  title: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  variant?: 'danger' | 'default';
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDialog({
  isOpen, title, message,
  confirmText = 'Confirmar', cancelText = 'Cancelar',
  variant = 'default', onConfirm, onCancel,
}: ConfirmDialogProps) {
  useEffect(() => {
    if (!isOpen) return;
    const h = (e: KeyboardEvent) => { if (e.key === 'Escape') onCancel(); };
    document.addEventListener('keydown', h);
    return () => document.removeEventListener('keydown', h);
  }, [isOpen, onCancel]);

  if (!isOpen) return null;

  const confirmCls = variant === 'danger'
    ? 'bg-negado hover:brightness-110 hover:shadow-lg hover:shadow-negado/25 hover:-translate-y-px'
    : 'bg-primario hover:brightness-110 hover:shadow-lg hover:shadow-primario/25 hover:-translate-y-px';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 animate-fade-in"
      style={{ backgroundColor: 'rgba(0,0,0,0.45)', backdropFilter: 'blur(4px)' }}
      onClick={onCancel}
    >
      <div
        className="relative bg-white rounded-2xl shadow-2xl animate-scale-in w-[440px]"
        onClick={e => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-7 pt-6 pb-1">
          <div className="flex items-center gap-2.5">
            {variant === 'danger' && <AlertTriangle className="h-5 w-5 text-negado flex-shrink-0" />}
            <h2 className="text-lg font-extrabold text-secundario">{title}</h2>
          </div>
          <button
            onClick={onCancel}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-gris30 hover:bg-gris10 hover:text-secundario transition-all"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="mx-7 mt-3 h-px bg-gris10" />
        <p className="px-7 py-5 text-sm font-medium text-gris50 leading-relaxed">{message}</p>
        <div className="flex items-center justify-end gap-3 px-7 pb-6">
          <button
            onClick={onCancel}
            className="h-[40px] min-w-[110px] rounded-xl border-2 border-gris10 px-4 text-sm font-semibold text-secundario hover:bg-gris10 transition-all active:scale-[0.97]"
          >
            {cancelText}
          </button>
          <button
            onClick={onConfirm}
            className={`h-[40px] min-w-[140px] rounded-xl px-4 text-sm font-semibold text-white transition-all active:scale-[0.97] ${confirmCls}`}
          >
            {confirmText}
          </button>
        </div>
      </div>
    </div>
  );
}

// ── AlertDialog ───────────────────────────────────────────────────────────────

interface AlertDialogProps {
  isOpen: boolean;
  title: string;
  message: string;
  variant?: 'success' | 'error' | 'info';
  onClose: () => void;
}

export function AlertDialog({ isOpen, title, message, variant = 'info', onClose }: AlertDialogProps) {
  useEffect(() => {
    if (!isOpen) return;
    const h = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', h);
    return () => document.removeEventListener('keydown', h);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const Icon = variant === 'success' ? CheckCircle : variant === 'error' ? AlertTriangle : Info;
  const iconCls = variant === 'success' ? 'text-aceptado' : variant === 'error' ? 'text-negado' : 'text-primario';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 animate-fade-in"
      style={{ backgroundColor: 'rgba(0,0,0,0.45)', backdropFilter: 'blur(4px)' }}
      onClick={onClose}
    >
      <div
        className="relative bg-white rounded-2xl shadow-2xl animate-scale-in w-[420px]"
        onClick={e => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-7 pt-6 pb-1">
          <div className="flex items-center gap-2.5">
            <Icon className={`h-5 w-5 flex-shrink-0 ${iconCls}`} />
            <h2 className="text-lg font-extrabold text-secundario">{title}</h2>
          </div>
          <button
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-gris30 hover:bg-gris10 hover:text-secundario transition-all"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="mx-7 mt-3 h-px bg-gris10" />
        <p className="px-7 py-5 text-sm font-medium text-gris50 leading-relaxed">{message}</p>
        <div className="flex items-center justify-end px-7 pb-6">
          <button
            onClick={onClose}
            className="h-[40px] min-w-[110px] rounded-xl bg-primario px-4 text-sm font-semibold text-white hover:brightness-110 hover:shadow-lg hover:shadow-primario/25 hover:-translate-y-px transition-all active:scale-[0.97]"
          >
            Aceptar
          </button>
        </div>
      </div>
    </div>
  );
}
