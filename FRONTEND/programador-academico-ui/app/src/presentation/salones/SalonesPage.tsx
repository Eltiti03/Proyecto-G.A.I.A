import React, { useState } from 'react';
import { Plus, FileUp, DoorOpen, Users } from 'lucide-react';
import { Salon, TIPO_SALON_LABEL, TipoSalon } from '../../core/entities/salon.entity';
import { SalonRepository } from '../../infrastructure/repositories/salon.repository';
import { useSalones } from '../../shared/hooks/useSalones';
import { RowActionsMenu } from '../../shared/components/RowActionsMenu';
import { ConfirmDialog, AlertDialog } from '../../shared/components/AppDialog';
import { SalonModal } from './components/SalonModal';
import { UploadSalonesModal } from './components/UploadSalonesModal';

type AlertState = { open: boolean; title: string; message: string; variant: 'success' | 'error' | 'info' };
type ConfirmState = { open: boolean; title: string; message: string; onConfirm: () => void };

const CLOSED_ALERT: AlertState = { open: false, title: '', message: '', variant: 'info' };
const CLOSED_CONFIRM: ConfirmState = { open: false, title: '', message: '', onConfirm: () => {} };

const TIPO_COLOR: Record<TipoSalon, string> = {
  normal: '#3B82F6',
  laboratorio: '#10B981',
  sala_compu: '#F59E0B',
};

export default function SalonesPage() {
  const { salones, refresh } = useSalones();

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isUploadOpen, setIsUploadOpen] = useState(false);
  const [editar, setEditar] = useState<Salon | null>(null);
  const [alertState, setAlertState] = useState<AlertState>(CLOSED_ALERT);
  const [confirmState, setConfirmState] = useState<ConfirmState>(CLOSED_CONFIRM);

  const showAlert = (title: string, message: string, variant: AlertState['variant'] = 'info') =>
    setAlertState({ open: true, title, message, variant });

  const handleSave = async (data: { nombre: string; capacidad_maxima: number | null; tipo: TipoSalon }) => {
    try {
      if (editar) {
        await SalonRepository.update(editar.id, data);
      } else {
        await SalonRepository.create(data);
      }
      await refresh();
      setIsModalOpen(false);
    } catch (err: any) {
      showAlert('Error al guardar', err.response?.data?.detail ?? err.message ?? 'No se pudo guardar el salón.', 'error');
    }
  };

  const handleDelete = (s: Salon) => {
    setConfirmState({
      open: true,
      title: 'Eliminar salón',
      message: `¿Eliminar "${s.nombre}"? Las programaciones que lo usen quedarán sin salón.`,
      onConfirm: async () => {
        setConfirmState(CLOSED_CONFIRM);
        try {
          await SalonRepository.delete(s.id);
          await refresh();
        } catch (err: any) {
          showAlert('No se puede eliminar', err.response?.data?.detail ?? err.message ?? 'Error.', 'error');
        }
      },
    });
  };

  return (
    <div className="flex h-full w-full flex-col p-6 2xl:items-center gap-6 overflow-auto bg-[#F9FAFB]">
      <div className="flex w-full flex-col gap-6 xl:max-w-7xl">

        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-col gap-1">
            <h1 className="text-2xl font-extrabold text-secundario">Salones</h1>
            <p className="text-body font-medium text-gris50">Salones disponibles para programar clases</p>
          </div>
          <div className="flex gap-3">
            <button
              onClick={() => setIsUploadOpen(true)}
              className="flex items-center gap-2 rounded-lg border-2 border-gris10 bg-blanco px-4 py-3 text-gris50 transition hover:bg-gris10 shadow-sm"
            >
              <FileUp className="h-5 w-5" />
              <span className="font-semibold">Subir Excel</span>
            </button>
            <button
              onClick={() => { setEditar(null); setIsModalOpen(true); }}
              className="flex items-center gap-2 rounded-lg bg-primario px-4 py-3 text-white transition hover:opacity-90 shadow-md"
            >
              <Plus className="h-5 w-5" />
              <span className="font-semibold">Añadir salón</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {salones.map(s => (
            <div
              key={s.id}
              className="group flex items-center justify-between rounded-2xl border-2 border-gris10 bg-blanco p-4 transition hover:border-primario hover:shadow-md"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span style={{ background: TIPO_COLOR[s.tipo] }} className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-lg text-white">
                  <DoorOpen className="h-5 w-5" />
                </span>
                <div className="flex flex-col min-w-0">
                  <span className="truncate text-sm font-bold text-secundario">{s.nombre}</span>
                  <span className="text-xs font-medium text-gris50">
                    {TIPO_SALON_LABEL[s.tipo]}
                    {s.capacidad_maxima != null && (
                      <span className="ml-2 inline-flex items-center gap-1"><Users className="h-3 w-3" />{s.capacidad_maxima}</span>
                    )}
                  </span>
                </div>
              </div>
              <RowActionsMenu
                onEdit={() => { setEditar(s); setIsModalOpen(true); }}
                onDelete={() => handleDelete(s)}
              />
            </div>
          ))}
          {salones.length === 0 && (
            <div className="col-span-full rounded-2xl border border-gris10 bg-white p-8 text-center text-sm font-medium text-gris50">
              No hay salones registrados. Añade uno o sube un Excel.
            </div>
          )}
        </div>
      </div>

      <SalonModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        inicial={editar}
        onSave={handleSave}
      />

      <UploadSalonesModal
        isOpen={isUploadOpen}
        onClose={() => setIsUploadOpen(false)}
        onSuccess={refresh}
      />

      <ConfirmDialog
        isOpen={confirmState.open}
        title={confirmState.title}
        message={confirmState.message}
        confirmText="Eliminar"
        variant="danger"
        onConfirm={confirmState.onConfirm}
        onCancel={() => setConfirmState(CLOSED_CONFIRM)}
      />

      <AlertDialog
        isOpen={alertState.open}
        title={alertState.title}
        message={alertState.message}
        variant={alertState.variant}
        onClose={() => setAlertState(CLOSED_ALERT)}
      />
    </div>
  );
}
