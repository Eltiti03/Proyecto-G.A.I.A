import React, { useState } from 'react';
import { useAsignaturasViewModel } from './useAsignaturasViewModel';
import { AsignaturaTable } from './components/AsignaturaTable';
import { AsignaturaModal } from './components/AsignaturaModal';
import { Asignatura } from '../../core/entities/asignatura.entity';
import { Search, Plus, SlidersHorizontal } from 'lucide-react';
import { ConfirmDialog, AlertDialog } from '../../shared/components/AppDialog';
import { FiltrosDialog, FiltroGrupo } from '../../shared/components/FiltrosDialog';
import { DetailDialog } from '../../shared/components/DetailDialog';
import { useProgramas } from '../../shared/hooks/useProgramas';

type AlertState = { open: boolean; title: string; message: string; variant: 'success' | 'error' | 'info' };
type ConfirmState = { open: boolean; title: string; message: string; onConfirm: () => void };

const CLOSED_ALERT: AlertState = { open: false, title: '', message: '', variant: 'info' };
const CLOSED_CONFIRM: ConfirmState = { open: false, title: '', message: '', onConfirm: () => {} };

export default function AsignaturasPage() {
  const { asignaturas, docentes, loading, error, refreshAsignaturas, createAsignatura, updateAsignatura, deleteAsignatura } = useAsignaturasViewModel();
  const { label } = useProgramas();
  const programaLabel = (codigo: string) => (codigo === 'mixto' ? 'Mixto' : label(codigo));

  const [searchTerm, setSearchTerm] = useState('');
  const [selectedAsignatura, setSelectedAsignatura] = useState<Asignatura | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalType, setModalType] = useState<'Crear' | 'Editar'>('Crear');
  const [alertState, setAlertState] = useState<AlertState>(CLOSED_ALERT);
  const [confirmState, setConfirmState] = useState<ConfirmState>(CLOSED_CONFIRM);
  const [filtrosOpen, setFiltrosOpen] = useState(false);
  const [filtros, setFiltros] = useState<Record<string, string>>({ programa: '', nivel: '', grupo: '' });
  const [detalle, setDetalle] = useState<Asignatura | null>(null);

  const filtroGrupos: FiltroGrupo[] = React.useMemo(() => {
    const programas = Array.from(new Set(asignaturas.map(a => a.programa))).sort();
    const niveles = Array.from(new Set(asignaturas.map(a => a.nivel))).sort((x, y) => x - y);
    const grupos = Array.from(new Set(asignaturas.map(a => a.grupo))).sort();
    return [
      { key: 'programa', label: 'Programa', options: programas.map(p => ({ value: p, label: programaLabel(p) })) },
      { key: 'nivel', label: 'Semestre', options: niveles.map(n => ({ value: String(n), label: `Semestre ${n}` })) },
      { key: 'grupo', label: 'Grupo', options: grupos.map(g => ({ value: g, label: `Grupo ${g}` })) },
    ];
  }, [asignaturas]);

  const filtrosActivos = Object.values(filtros).filter(Boolean).length;

  const showAlert = (title: string, message: string, variant: AlertState['variant'] = 'info') =>
    setAlertState({ open: true, title, message, variant });

  const showConfirm = (title: string, message: string, onConfirm: () => void) =>
    setConfirmState({ open: true, title, message, onConfirm });

  const filteredAsignaturas = asignaturas.filter(a => {
    const q = searchTerm.toLowerCase();
    const matchTexto = !q ||
      a.nombre.toLowerCase().includes(q) ||
      a.grupo.toLowerCase().includes(q) ||
      a.programa.toLowerCase().includes(q) ||
      (a.docente_nombre ?? '').toLowerCase().includes(q);
    const matchFiltros =
      (!filtros.programa || a.programa === filtros.programa) &&
      (!filtros.nivel || String(a.nivel) === filtros.nivel) &&
      (!filtros.grupo || a.grupo === filtros.grupo);
    return matchTexto && matchFiltros;
  });

  const handleOpenCreateModal = () => {
    setSelectedAsignatura(null);
    setModalType('Crear');
    setIsModalOpen(true);
  };

  const handleOpenEditModal = (asignatura: Asignatura) => {
    setSelectedAsignatura(asignatura);
    setModalType('Editar');
    setIsModalOpen(true);
  };

  const handleSaveModal = async (asignaturaInfo: Partial<Asignatura>) => {
    try {
      if (modalType === 'Editar' && asignaturaInfo.id) {
        const { id, esta_activo, ...data } = asignaturaInfo;
        await updateAsignatura(id, data);
      } else {
        const { id, esta_activo, ...data } = asignaturaInfo;
        await createAsignatura(data as Omit<Asignatura, 'id' | 'esta_activo'>);
      }
      setIsModalOpen(false);
    } catch (err: any) {
      showAlert('Error al guardar', err.message || 'No se pudo guardar la asignatura.', 'error');
    }
  };

  const handleDelete = (asignatura: Asignatura) => {
    showConfirm(
      'Eliminar asignatura',
      `¿Estás seguro de eliminar "${asignatura.nombre}"? Esta acción no se puede deshacer.`,
      async () => {
        setConfirmState(CLOSED_CONFIRM);
        try {
          await deleteAsignatura(asignatura.id!);
        } catch (err: any) {
          showAlert('Error al eliminar', err.message || 'No se pudo eliminar la asignatura.', 'error');
        }
      },
    );
  };

  return (
    <div className="flex h-full w-full flex-col p-6 2xl:flex-row 2xl:items-start 2xl:justify-center gap-6 overflow-auto bg-[#F9FAFB]">
      <div className="flex flex-1 flex-col gap-6 w-full xl:max-w-7xl">

        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-col gap-1">
            <h1 className="text-2xl font-extrabold text-secundario">Asignaturas</h1>
            <p className="text-body font-medium text-gris50">Todas las asignaturas registradas</p>
          </div>
          <div className="flex gap-4">
            <button
              onClick={handleOpenCreateModal}
              className="flex items-center gap-2 rounded-lg bg-primario px-4 py-3 text-white transition hover:opacity-90 shadow-md"
            >
              <Plus className="h-5 w-5" />
              <span className="font-semibold">Agregar materia</span>
            </button>
          </div>
        </div>

        <div className="flex w-full items-center gap-3">
          <div className="relative w-full md:w-[360px]">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gris30" />
            <input
              type="text"
              placeholder="Buscar materia, grupo, programa o docente..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full rounded-lg border-2 border-gris10 bg-blanco py-[10px] pl-10 pr-4 text-sm font-semibold outline-none focus:border-primario"
            />
          </div>
          <button
            onClick={() => setFiltrosOpen(true)}
            className={`relative flex items-center gap-2 rounded-lg border-2 px-4 py-[10px] text-sm font-semibold transition-colors ${
              filtrosActivos ? 'border-primario bg-primario/5 text-primario' : 'border-gris10 bg-blanco text-gris50 hover:border-primario hover:text-primario'
            }`}
          >
            <SlidersHorizontal className="h-4 w-4" />
            Filtros
            {filtrosActivos > 0 && (
              <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-primario px-1.5 text-[10px] font-bold text-white">{filtrosActivos}</span>
            )}
          </button>
        </div>

        {error && (
          <div className="rounded-xl border border-negado/30 bg-negado/5 p-4 text-sm font-semibold text-negado">
            {error}
          </div>
        )}

        {loading ? (
          <div className="flex min-h-[65vh] w-full items-center justify-center">
            <div className="h-14 w-14 animate-spin rounded-full border-4 border-gris10 border-t-secundario" />
          </div>
        ) : (
          <div className="w-full flex-1 rounded-xl shadow-sm">
            <AsignaturaTable
              asignaturas={filteredAsignaturas}
              onEdit={handleOpenEditModal}
              onDelete={handleDelete}
              onDetails={setDetalle}
              onSelect={setSelectedAsignatura}
              selectedId={selectedAsignatura?.id}
            />
          </div>
        )}
      </div>

      <AsignaturaModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        tipoFormulario={modalType}
        asignaturaInicial={selectedAsignatura}
        docentes={docentes}
        asignaturas={asignaturas}
        onSave={handleSaveModal}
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

      <FiltrosDialog
        isOpen={filtrosOpen}
        grupos={filtroGrupos}
        values={filtros}
        onChange={(key, value) => setFiltros(f => ({ ...f, [key]: value }))}
        onClear={() => setFiltros({ programa: '', nivel: '', grupo: '' })}
        onClose={() => setFiltrosOpen(false)}
      />

      <DetailDialog
        isOpen={!!detalle}
        title={detalle?.nombre ?? ''}
        subtitle={detalle ? `${(detalle.programas?.length ?? 0) > 1 ? 'Mixta' : programaLabel(detalle.programa)} — Grupo ${detalle.grupo}` : ''}
        fields={detalle ? [
          { label: 'Semestre', value: detalle.nivel },
          { label: 'Grupo', value: detalle.grupo },
          { label: (detalle.programas?.length ?? 0) > 1 ? 'Programas' : 'Programa',
            value: (detalle.programas?.length ? detalle.programas : [detalle.programa]).map(programaLabel).join(', ') },
          { label: 'Créditos', value: detalle.creditos },
          { label: 'Horas/sem', value: `${detalle.horas}h` },
          { label: 'Programadas', value: `${detalle.horas_programadas ?? 0}/${detalle.horas}h` },
          { label: 'Docente', value: detalle.docente_nombre ?? 'Sin asignar', full: true },
          ...(detalle.compartida_con_nombre ? [{ label: 'Vinculada con', value: detalle.compartida_con_nombre, full: true }] : []),
        ] : []}
        onClose={() => setDetalle(null)}
      />
    </div>
  );
}
