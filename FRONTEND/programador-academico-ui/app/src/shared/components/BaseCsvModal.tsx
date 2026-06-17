import React, { useState, useRef } from 'react';
import { FileUp, X } from 'lucide-react';

interface BaseCsvModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  title: string;
  description: string;
  uploadAction: (file: File) => Promise<void>;
}

export function BaseCsvModal({ 
  isOpen, 
  onClose, 
  onSuccess,
  title,
  description,
  uploadAction 
}: BaseCsvModalProps) {
  const [isDragging, setIsDragging] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!isOpen) return null;

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const processFile = async (file: File) => {
    if (!file.name.endsWith('.csv')) {
      setError('Por favor sube un archivo con extensión .csv');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      await uploadAction(file);
      setLoading(false);
      onSuccess();
      onClose();
    } catch (err: any) {
      setLoading(false);
      setError(err.message || 'Error de conexión al cargar el archivo');
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      processFile(e.dataTransfer.files[0]);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      processFile(e.target.files[0]);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 animate-fade-in" style={{ backgroundColor: 'rgba(0,0,0,0.45)', backdropFilter: 'blur(4px)' }}>
      <div className="relative w-full max-w-md rounded-2xl bg-white p-6 shadow-xl animate-scale-in">
        <button 
          onClick={onClose}
          className="absolute right-4 top-4 rounded-full p-2 text-gris50 transition-colors hover:bg-gray-100"
        >
          <X className="h-5 w-5" />
        </button>
        
        <h2 className="mb-2 text-xl font-bold text-secundario">{title}</h2>
        <p className="mb-6 text-sm text-gris50">{description}</p>

        <div 
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          onClick={() => fileInputRef.current?.click()}
          className={`flex min-h-[200px] cursor-pointer flex-col items-center justify-center rounded-[16px] border-2 border-dashed transition-colors
            ${isDragging ? 'border-primario bg-primario/5' : 'border-gris30 bg-gray-50 hover:bg-gray-100'}`}
        >
          <FileUp className={`mb-4 h-12 w-12 ${isDragging ? 'text-primario' : 'text-gris50'}`} />
          <span className="font-bold text-secundario">Haz click o arrastra tu archivo aquí</span>
          <span className="mt-2 text-sm text-gris50">Max 10MB (.csv)</span>
          
          <input 
            type="file" 
            accept=".csv"
            className="hidden" 
            ref={fileInputRef}
            onChange={handleFileChange}
          />
        </div>

        {error && (
          <div className="mt-4 rounded-lg bg-negado/10 p-3 text-sm font-semibold text-negado break-words">
            {error}
          </div>
        )}

        {loading && (
          <div className="mt-4 text-center text-sm font-bold text-primario">
            Subiendo archivo...
          </div>
        )}
      </div>
    </div>
  );
}
