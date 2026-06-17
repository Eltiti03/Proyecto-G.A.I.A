import React from 'react';
import { BaseCsvModal } from '../../../shared/components/BaseCsvModal';
import api from '../../../infrastructure/api/api';

interface UploadCsvModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export function UploadCsvModal({ isOpen, onClose, onSuccess }: UploadCsvModalProps) {
  
  const uploadAction = async (file: File) => {
    const formData = new FormData();
    formData.append('file', file);
    
    try {
      await api.post('/alumnos/cargar-alumnos-csv', formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      });
    } catch (error: any) {
      const message = error.response?.data?.detail || 'Error al procesar el archivo CSV';
      throw new Error(message);
    }
  };

  return (
    <BaseCsvModal
      isOpen={isOpen}
      onClose={onClose}
      onSuccess={onSuccess}
      title="Subir archivo CSV"
      description="Sube el listado de estudiantes en formato CSV."
      uploadAction={uploadAction}
    />
  );
}
