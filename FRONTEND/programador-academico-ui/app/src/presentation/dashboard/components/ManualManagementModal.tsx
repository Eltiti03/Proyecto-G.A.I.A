import React from 'react';
import { useNavigate } from 'react-router-dom';
import { BaseModal } from '../../../shared/components/BaseModal';
import { Calendar, ChevronRight } from 'lucide-react';

interface ManualManagementModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (msg: string) => void;
}

export function ManualManagementModal({ isOpen, onClose }: ManualManagementModalProps) {
  const navigate = useNavigate();

  return (
    <BaseModal
      isOpen={isOpen}
      onClose={onClose}
      title="Gestión Manual"
    >
      <div className="flex flex-col gap-3 py-2">
        <button
          onClick={() => { navigate('/calendario'); onClose(); }}
          className="flex items-center justify-between w-full p-4 rounded-xl border-2 border-gris10 bg-white hover:border-primario hover:bg-primario/5 transition group"
        >
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 flex items-center justify-center rounded-lg bg-red-50 text-primario">
              <Calendar size={20} />
            </div>
            <div className="text-left">
              <p className="font-bold text-secundario">Programar Clase</p>
              <p className="text-xs text-gris50">Ir al calendario principal</p>
            </div>
          </div>
          <ChevronRight className="text-gris30 group-hover:text-primario transition" size={20} />
        </button>
      </div>
    </BaseModal>
  );
}
