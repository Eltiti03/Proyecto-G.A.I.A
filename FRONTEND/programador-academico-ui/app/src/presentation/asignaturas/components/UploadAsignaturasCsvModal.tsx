import React from 'react';
import { BaseCsvModal } from '../../../shared/components/BaseCsvModal';
import { AsignaturaRepository } from '../../../infrastructure/repositories/asignatura.repository';

interface UploadAsignaturasCsvModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export function UploadAsignaturasCsvModal({ isOpen, onClose, onSuccess }: UploadAsignaturasCsvModalProps) {
  
  const uploadAction = async (file: File) => {
    await AsignaturaRepository.uploadCsv(file);
  };

  return (
    <BaseCsvModal
      isOpen={isOpen}
      onClose={onClose}
      onSuccess={onSuccess}
      title="Subir Pénsum (CSV)"
      description="Sube el archivo CSV con los datos de las materias."
      uploadAction={uploadAction}
    />
  );
}
