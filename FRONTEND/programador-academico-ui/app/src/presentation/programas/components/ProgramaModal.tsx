import React, { useEffect, useState } from 'react';
import { BaseModal } from '../../../shared/components/BaseModal';
import { Programa } from '../../../core/entities/programa.entity';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onSave: (nombre: string, color: string) => void;
  inicial?: Programa | null;
}

export function ProgramaModal({ isOpen, onClose, onSave, inicial }: Props) {
  const [nombre, setNombre] = useState('');
  const [color, setColor] = useState('#3B82F6');

  useEffect(() => {
    if (isOpen) {
      setNombre(inicial?.nombre ?? '');
      setColor(inicial?.color ?? '#3B82F6');
    }
  }, [isOpen, inicial]);

  return (
    <BaseModal
      isOpen={isOpen}
      onClose={onClose}
      title={inicial ? 'Editar programa' : 'Nuevo programa'}
      saveText={inicial ? 'Guardar' : 'Crear'}
      onSave={() => { if (nombre.trim()) onSave(nombre.trim(), color); }}
    >
      <div className="flex flex-col gap-1.5">
        <label className="text-sm font-medium text-secundario">Nombre</label>
        <input
          autoFocus value={nombre} onChange={e => setNombre(e.target.value)}
          placeholder="Ej: Ingeniería Civil"
          className="h-[40px] rounded-lg border-2 border-gris10 px-3 text-sm font-semibold outline-none focus:border-primario"
        />
      </div>
      <div className="flex flex-col gap-1.5">
        <label className="text-sm font-medium text-secundario">Color (opcional)</label>
        <div className="flex items-center gap-3">
          <input type="color" value={color} onChange={e => setColor(e.target.value)}
            className="h-10 w-14 rounded-lg border-2 border-gris10 cursor-pointer" />
          <input value={color} onChange={e => setColor(e.target.value)}
            className="h-[40px] flex-1 rounded-lg border-2 border-gris10 px-3 text-sm font-mono outline-none focus:border-primario" />
        </div>
      </div>
    </BaseModal>
  );
}
