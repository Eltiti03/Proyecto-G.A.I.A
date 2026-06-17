import React, { useEffect, useState } from 'react';
import { BaseModal } from '../../../shared/components/BaseModal';
import { Salon, TIPOS_SALON, TIPO_SALON_LABEL, TipoSalon } from '../../../core/entities/salon.entity';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onSave: (data: { nombre: string; capacidad_maxima: number | null; tipo: TipoSalon }) => void;
  inicial?: Salon | null;
}

export function SalonModal({ isOpen, onClose, onSave, inicial }: Props) {
  const [nombre, setNombre] = useState('');
  const [capacidad, setCapacidad] = useState('');
  const [tipo, setTipo] = useState<TipoSalon>('sala_compu');

  useEffect(() => {
    if (isOpen) {
      setNombre(inicial?.nombre ?? '');
      setCapacidad(inicial?.capacidad_maxima != null ? String(inicial.capacidad_maxima) : '');
      setTipo(inicial?.tipo ?? 'sala_compu');
    }
  }, [isOpen, inicial]);

  const inputClass = 'h-[40px] rounded-lg border-2 border-gris10 px-3 text-sm font-semibold outline-none focus:border-primario';

  return (
    <BaseModal
      isOpen={isOpen}
      onClose={onClose}
      title={inicial ? 'Editar salón' : 'Nuevo salón'}
      saveText={inicial ? 'Guardar' : 'Crear'}
      onSave={() => {
        if (!nombre.trim()) return;
        const cap = capacidad.trim() === '' ? null : Number(capacidad);
        onSave({ nombre: nombre.trim(), capacidad_maxima: Number.isFinite(cap as number) ? (cap as number) : null, tipo });
      }}
    >
      <div className="flex flex-col gap-1.5">
        <label className="text-sm font-medium text-secundario">Nombre</label>
        <input
          autoFocus value={nombre} onChange={e => setNombre(e.target.value)}
          placeholder="Ej: Bloque A - 301"
          className={inputClass}
        />
      </div>
      <div className="flex flex-col gap-1.5">
        <label className="text-sm font-medium text-secundario">Capacidad máxima (opcional)</label>
        <input
          type="number" min={0} value={capacidad} onChange={e => setCapacidad(e.target.value)}
          placeholder="Ej: 35"
          className={inputClass}
        />
      </div>
      <div className="flex flex-col gap-1.5">
        <label className="text-sm font-medium text-secundario">Tipo</label>
        <select
          value={tipo} onChange={e => setTipo(e.target.value as TipoSalon)}
          className={`${inputClass} appearance-none cursor-pointer`}
        >
          {TIPOS_SALON.map(t => <option key={t} value={t}>{TIPO_SALON_LABEL[t]}</option>)}
        </select>
      </div>
    </BaseModal>
  );
}
