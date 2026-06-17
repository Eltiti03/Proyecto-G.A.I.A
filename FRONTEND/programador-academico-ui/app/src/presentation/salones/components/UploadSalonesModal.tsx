import React, { useRef, useState } from 'react';
import { FileUp, X } from 'lucide-react';
import { SalonRepository } from '../../../infrastructure/repositories/salon.repository';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

type State = 'idle' | 'loading' | 'error' | 'success';

export function UploadSalonesModal({ isOpen, onClose, onSuccess }: Props) {
  const [state, setState] = useState<State>('idle');
  const [isDragging, setIsDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ creados: number; actualizados: number } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!isOpen) return null;

  const reset = () => {
    setState('idle'); setError(null); setResult(null); setIsDragging(false);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleClose = () => { reset(); onClose(); };

  const processFile = async (file: File) => {
    if (!file.name.endsWith('.xlsx')) {
      setError('Solo se aceptan archivos .xlsx');
      setState('error');
      return;
    }
    setState('loading');
    try {
      const data = await SalonRepository.uploadExcel(file);
      setResult(data);
      setState('success');
      onSuccess();
    } catch (err: any) {
      setError(err.response?.data?.detail || err.message || 'Error al procesar el archivo');
      setState('error');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 animate-fade-in" style={{ backgroundColor: 'rgba(0,0,0,0.45)', backdropFilter: 'blur(4px)' }}>
      <div className="relative w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl animate-scale-in">
        <button onClick={handleClose} className="absolute right-4 top-4 rounded-full p-2 text-gris50 transition-colors hover:bg-gris10">
          <X className="h-5 w-5" />
        </button>

        <h2 className="mb-1 text-xl font-bold text-secundario">Subir salones</h2>
        <p className="mb-6 text-sm text-gris50">Excel (.xlsx) con columnas <b>nombre</b> (requerida), <b>capacidad</b> y <b>tipo</b>. Primera fila = encabezados.</p>

        {state === 'idle' && (
          <label
            htmlFor="salones-file-input"
            onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
            onDragLeave={(e) => { e.preventDefault(); setIsDragging(false); }}
            onDrop={(e) => { e.preventDefault(); setIsDragging(false); if (e.dataTransfer.files[0]) processFile(e.dataTransfer.files[0]); }}
            className={`flex min-h-[180px] cursor-pointer flex-col items-center justify-center rounded-[16px] border-2 border-dashed transition-colors
              ${isDragging ? 'border-primario bg-primario/5' : 'border-gris30 bg-gray-50 hover:bg-gray-100'}`}
          >
            <FileUp className={`mb-4 h-12 w-12 ${isDragging ? 'text-primario' : 'text-gris50'}`} />
            <span className="font-bold text-secundario">Haz click o arrastra tu archivo aquí</span>
            <span className="mt-2 text-sm text-gris50">Solo .xlsx — máx. 10MB</span>
            <input
              id="salones-file-input" type="file" accept=".xlsx" className="hidden" ref={fileInputRef}
              onChange={(e) => { if (e.target.files?.[0]) processFile(e.target.files[0]); }}
            />
          </label>
        )}

        {state === 'loading' && (
          <div className="flex min-h-[180px] flex-col items-center justify-center gap-4">
            <div className="h-12 w-12 animate-spin rounded-full border-4 border-gris10 border-t-primario" />
            <span className="text-sm font-bold text-gris50">Procesando archivo...</span>
          </div>
        )}

        {state === 'error' && (
          <div className="flex flex-col gap-4">
            <div className="rounded-xl border border-negado/30 bg-negado/5 p-4 text-sm font-semibold text-negado break-words">{error}</div>
            <button onClick={reset} className="w-full rounded-xl border-2 border-primario py-2 text-sm font-bold text-primario hover:bg-primario/5 transition">
              Volver a intentar
            </button>
          </div>
        )}

        {state === 'success' && result && (
          <div className="flex flex-col gap-4">
            <div className="rounded-xl border border-aceptado/30 bg-aceptado/5 p-4">
              <p className="font-bold text-aceptado">
                {result.creados} creado{result.creados !== 1 ? 's' : ''}, {result.actualizados} actualizado{result.actualizados !== 1 ? 's' : ''}
              </p>
            </div>
            <button onClick={handleClose} className="w-full rounded-xl bg-primario py-2 text-sm font-bold text-white hover:opacity-90 transition">
              Cerrar
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
