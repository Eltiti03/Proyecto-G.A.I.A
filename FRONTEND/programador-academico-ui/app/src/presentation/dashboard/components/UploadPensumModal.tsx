import React, { useState, useRef } from 'react';
import { FileUp, X } from 'lucide-react';
import api from '../../../infrastructure/api/api';

interface ValidationItem {
  fila: number;
  razon: string;
}

interface UploadResult {
  procesadas: number;
  advertencias: ValidationItem[];
  errores: ValidationItem[];
}

interface UploadPensumModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

type ModalState = 'idle' | 'loading' | 'errors' | 'confirm_warnings' | 'success';

export function UploadPensumModal({ isOpen, onClose, onSuccess }: UploadPensumModalProps) {
  const [modalState, setModalState] = useState<ModalState>('idle');
  const [result, setResult] = useState<UploadResult | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!isOpen) return null;

  const reset = () => {
    setModalState('idle');
    setResult(null);
    setPendingFile(null);
    setIsDragging(false);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleClose = () => {
    reset();
    onClose();
  };

  const afterSuccess = (_data: UploadResult) => {
    onSuccess();
    setModalState('success');
  };

  const uploadFile = async (file: File) => {
    if (!file.name.endsWith('.xlsx')) {
      setResult({ procesadas: 0, advertencias: [], errores: [{ fila: 0, razon: 'Solo se aceptan archivos .xlsx' }] });
      setModalState('errors');
      return;
    }

    setModalState('loading');
    const formData = new FormData();
    formData.append('file', file);

    try {
      const res = await api.post('/pensum/upload-pensum', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      const data: UploadResult = res.data;
      setResult(data);

      if (data.errores.length > 0) {
        setModalState('errors');
      } else if (data.advertencias.length > 0) {
        setPendingFile(file);
        setModalState('confirm_warnings');
      } else {
        afterSuccess(data);
      }
    } catch (err: any) {
      const msg = err.response?.data?.detail || 'Error al procesar el archivo';
      setResult({ procesadas: 0, advertencias: [], errores: [{ fila: 0, razon: msg }] });
      setModalState('errors');
    }
  };

  const processFile = (file: File) => uploadFile(file);

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files[0]) processFile(e.dataTransfer.files[0]);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files?.[0]) processFile(e.target.files[0]);
  };

  const handleConfirmWarnings = () => {
    if (result) afterSuccess(result);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 animate-fade-in" style={{ backgroundColor: 'rgba(0,0,0,0.45)', backdropFilter: 'blur(4px)' }}>
      <div className="relative w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl animate-scale-in">
        <button
          onClick={handleClose}
          className="absolute right-4 top-4 rounded-full p-2 text-gris50 transition-colors hover:bg-gris10"
        >
          <X className="h-5 w-5" />
        </button>

        <h2 className="mb-1 text-xl font-bold text-secundario">Subir datos de pensum</h2>
        <p className="mb-6 text-sm text-gris50">Carga el Excel del pensum (.xlsx) para actualizar docentes y asignaturas.</p>

        {/* IDLE */}
        {modalState === 'idle' && (
          <label
            htmlFor="pensum-file-input"
            onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
            onDragLeave={(e) => { e.preventDefault(); setIsDragging(false); }}
            onDrop={handleDrop}
            className={`flex min-h-[180px] cursor-pointer flex-col items-center justify-center rounded-[16px] border-2 border-dashed transition-colors
              ${isDragging ? 'border-primario bg-primario/5' : 'border-gris30 bg-gray-50 hover:bg-gray-100'}`}
          >
            <FileUp className={`mb-4 h-12 w-12 ${isDragging ? 'text-primario' : 'text-gris50'}`} />
            <span className="font-bold text-secundario">Haz click o arrastra tu archivo aquí</span>
            <span className="mt-2 text-sm text-gris50">Solo .xlsx — máx. 10MB</span>
            <input
              id="pensum-file-input"
              type="file"
              accept=".xlsx"
              className="hidden"
              ref={fileInputRef}
              onChange={handleFileChange}
            />
          </label>
        )}

        {/* LOADING */}
        {modalState === 'loading' && (
          <div className="flex min-h-[180px] flex-col items-center justify-center gap-4">
            <div className="h-12 w-12 animate-spin rounded-full border-4 border-gris10 border-t-primario" />
            <span className="text-sm font-bold text-gris50">Procesando archivo...</span>
          </div>
        )}

        {/* ERRORS */}
        {modalState === 'errors' && result && (
          <div className="flex flex-col gap-4">
            <div className="rounded-xl border border-negado/30 bg-negado/5 p-4">
              <p className="font-bold text-negado">
                {result.errores.length} error{result.errores.length !== 1 ? 'es' : ''} encontrado{result.errores.length !== 1 ? 's' : ''} — archivo no guardado
              </p>
              <ul className="mt-3 flex flex-col gap-1 max-h-48 overflow-y-auto">
                {result.errores.map((e, i) => (
                  <li key={i} className="text-sm text-gris50">
                    <span className="font-semibold text-negado">Fila {e.fila || '—'}</span> — {e.razon}
                  </li>
                ))}
              </ul>
            </div>
            <button
              onClick={reset}
              className="w-full rounded-xl border-2 border-primario py-2 text-sm font-bold text-primario hover:bg-primario/5 transition"
            >
              Corregir y volver a subir
            </button>
          </div>
        )}

        {/* CONFIRM WARNINGS */}
        {modalState === 'confirm_warnings' && result && (
          <div className="flex flex-col gap-4">
            <div className="rounded-xl border border-alertaAmarilla/30 bg-alertaAmarilla/5 p-4">
              <p className="font-bold text-alertaAmarilla">
                {result.advertencias.length} advertencia{result.advertencias.length !== 1 ? 's' : ''} encontrada{result.advertencias.length !== 1 ? 's' : ''}
              </p>
              <p className="mt-1 text-sm text-gris50">Los datos son válidos. ¿Deseas continuar con la carga?</p>
              <ul className="mt-3 flex flex-col gap-1 max-h-40 overflow-y-auto">
                {result.advertencias.map((a, i) => (
                  <li key={i} className="text-sm text-gris50">
                    <span className="font-semibold text-alertaAmarilla">Fila {a.fila}</span> — {a.razon}
                  </li>
                ))}
              </ul>
            </div>
            <div className="flex gap-3">
              <button
                onClick={reset}
                className="flex-1 rounded-xl border-2 border-gris10 py-2 text-sm font-bold text-gris50 hover:bg-gris10 transition"
              >
                Cancelar
              </button>
              <button
                onClick={handleConfirmWarnings}
                className="flex-1 rounded-xl bg-primario py-2 text-sm font-bold text-white hover:opacity-90 transition"
              >
                Continuar de todas formas
              </button>
            </div>
          </div>
        )}

        {/* SUCCESS */}
        {modalState === 'success' && result && (
          <div className="flex flex-col gap-4">
            <div className="rounded-xl border border-aceptado/30 bg-aceptado/5 p-4">
              <p className="font-bold text-aceptado">
                {result.procesadas} fila{result.procesadas !== 1 ? 's' : ''} procesada{result.procesadas !== 1 ? 's' : ''} correctamente
              </p>
              {result.advertencias.length > 0 && (
                <p className="mt-1 text-sm font-semibold text-alertaAmarilla">
                  {result.advertencias.length} advertencia{result.advertencias.length !== 1 ? 's' : ''} (datos guardados)
                </p>
              )}
            </div>
            <button
              onClick={handleClose}
              className="w-full rounded-xl bg-primario py-2 text-sm font-bold text-white hover:opacity-90 transition"
            >
              Cerrar
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
