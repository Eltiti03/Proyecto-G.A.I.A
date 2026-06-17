import React, { useState } from 'react';
import { Plus, ArrowLeft } from 'lucide-react';
import { useProgramas } from '../../shared/hooks/useProgramas';
import { Programa } from '../../core/entities/programa.entity';
import { ProgramaRepository } from '../../infrastructure/repositories/programa.repository';
import { RowActionsMenu } from '../../shared/components/RowActionsMenu';
import { ConfirmDialog, AlertDialog } from '../../shared/components/AppDialog';
import { ProgramaModal } from './components/ProgramaModal';
import { ProgramaHorarioView } from './components/ProgramaHorarioView';

type AlertState = { open: boolean; title: string; message: string; variant: 'success' | 'error' | 'info' };
type ConfirmState = { open: boolean; title: string; message: string; onConfirm: () => void };

const CLOSED_ALERT: AlertState = { open: false, title: '', message: '', variant: 'info' };
const CLOSED_CONFIRM: ConfirmState = { open: false, title: '', message: '', onConfirm: () => {} };

export default function ProgramasPage() {
  const { programas, refresh } = useProgramas();

  const [seleccionado, setSeleccionado] = useState<Programa | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editar, setEditar] = useState<Programa | null>(null);
  const [alertState, setAlertState] = useState<AlertState>(CLOSED_ALERT);
  const [confirmState, setConfirmState] = useState<ConfirmState>(CLOSED_CONFIRM);

  const showAlert = (title: string, message: string, variant: AlertState['variant'] = 'info') =>
    setAlertState({ open: true, title, message, variant });

  const handleOpenCreate = () => { setEditar(null); setIsModalOpen(true); };
  const handleOpenEdit = (p: Programa) => { setEditar(p); setIsModalOpen(true); };

  const handleSave = async (nombre: string, color: string) => {
    try {
      if (editar) {
        await ProgramaRepository.update(editar.id, { nombre, color });
      } else {
        await ProgramaRepository.create(nombre, color);
      }
      await refresh();
      setIsModalOpen(false);
    } catch (err: any) {
      showAlert('Error al guardar', err.response?.data?.detail ?? err.message ?? 'No se pudo guardar el programa.', 'error');
    }
  };

  const handleDelete = (p: Programa) => {
    setConfirmState({
      open: true,
      title: 'Eliminar programa',
      message: `¿Estás seguro de eliminar "${p.nombre}"? Esta acción no se puede deshacer.`,
      onConfirm: async () => {
        setConfirmState(CLOSED_CONFIRM);
        try {
          await ProgramaRepository.delete(p.id);
          await refresh();
          if (seleccionado?.id === p.id) setSeleccionado(null);
        } catch (err: any) {
          showAlert('No se puede eliminar', err.response?.data?.detail ?? err.message ?? 'No se pudo eliminar el programa.', 'error');
        }
      },
    });
  };

  return (
    <div className="flex h-full w-full flex-col p-6 2xl:items-center gap-6 overflow-auto bg-[#F9FAFB]">
      <div className="flex w-full flex-col gap-6 xl:max-w-7xl">

        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            {seleccionado && (
              <button
                onClick={() => setSeleccionado(null)}
                className="flex h-10 w-10 items-center justify-center rounded-lg border-2 border-gris10 text-gris50 transition hover:border-primario hover:text-primario"
                aria-label="Volver"
              >
                <ArrowLeft className="h-5 w-5" />
              </button>
            )}
            <div className="flex flex-col gap-1">
              <h1 className="text-2xl font-extrabold text-secundario">
                {seleccionado ? seleccionado.nombre : 'Programas'}
              </h1>
              <p className="text-body font-medium text-gris50">
                {seleccionado ? 'Horario solo lectura' : 'Programas académicos registrados'}
              </p>
            </div>
          </div>
          {!seleccionado && (
            <button
              onClick={handleOpenCreate}
              className="flex items-center gap-2 rounded-lg bg-primario px-4 py-3 text-white transition hover:opacity-90 shadow-md"
            >
              <Plus className="h-5 w-5" />
              <span className="font-semibold">Añadir programa</span>
            </button>
          )}
        </div>

        {seleccionado ? (
          <ProgramaHorarioView programa={seleccionado} />
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {programas.map(p => (
              <div
                key={p.id}
                onClick={() => setSeleccionado(p)}
                className="group flex cursor-pointer items-center justify-between rounded-2xl border-2 border-gris10 bg-blanco p-4 transition hover:border-primario hover:shadow-md"
              >
                <div className="flex items-center gap-3">
                  <span style={{ background: p.color }} className="h-4 w-4 flex-shrink-0 rounded-full" />
                  <div className="flex flex-col">
                    <span className="text-sm font-bold text-secundario">{p.nombre}</span>
                    <span className="text-xs font-medium text-gris50">{p.codigo}</span>
                  </div>
                </div>
                <div onClick={e => e.stopPropagation()}>
                  <RowActionsMenu
                    onEdit={() => handleOpenEdit(p)}
                    onDelete={() => handleDelete(p)}
                  />
                </div>
              </div>
            ))}
            {programas.length === 0 && (
              <div className="col-span-full rounded-2xl border border-gris10 bg-white p-8 text-center text-sm font-medium text-gris50">
                No hay programas registrados.
              </div>
            )}
          </div>
        )}
      </div>

      <ProgramaModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        inicial={editar}
        onSave={handleSave}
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
