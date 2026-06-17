import React from 'react';
import { BaseCsvModal } from '../../../shared/components/BaseCsvModal';
import api from '../../../infrastructure/api/api';

interface UploadDocentesCsvModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export function UploadDocentesCsvModal({ isOpen, onClose, onSuccess }: UploadDocentesCsvModalProps) {
  
  const uploadAction = async (file: File) => {
    const formData = new FormData();
    formData.append('file', file);
    
    try {
      await api.post('/docentes/cargar-nomina-csv', formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      });
    } catch (error: any) {
      const detail = error.response?.data?.detail;
      let message = 'Error al procesar el archivo CSV';
      
      if (Array.isArray(detail)) {
        message = detail.map((e: any) => e.msg).join(', ');
      } else if (typeof detail === 'string') {
        message = detail;
      }
      
      throw new Error(message);
    }
  };

  return (
    <BaseCsvModal
      isOpen={isOpen}
      onClose={onClose}
      onSuccess={onSuccess}
      title="Subir nómina de Docentes (CSV)"
      description="Sube el listado de docentes en formato CSV."
      uploadAction={uploadAction}
    />
  );
}
