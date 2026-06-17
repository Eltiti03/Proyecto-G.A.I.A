import React, { useState, useRef, useEffect } from 'react';
import { ChevronDown, X, Plus, Zap, FileDown, FileSpreadsheet, Trash2, CalendarOff } from 'lucide-react';
import { ProgramacionRepository } from '../../infrastructure/repositories/programacion.repository';
import { AlertDialog, ConfirmDialog } from '../../shared/components/AppDialog';
import { exportHorarioPDF, exportTodosSemestresPDF } from './utils/exportHorarioPDF';
import { useCalendarioViewModel } from './useCalendarioViewModel';
import { CalendarGrid } from './components/CalendarGrid';
import { ProgramacionModal } from './components/ProgramacionModal';
import { GenerarCalendarioModal } from './components/GenerarCalendarioModal';
import { DiaSemana, HoraValida, Programacion } from '../../core/entities/programacion.entity';
import { RestriccionesPanel } from './components/RestriccionesPanel';
import { useProgramas } from '../../shared/hooks/useProgramas';
import { useSalones } from '../../shared/hooks/useSalones';

interface ToastInfo {
  message: string;
  visible: boolean;
}

const CalendarioPage: React.FC = () => {
  const { programas, label, color } = useProgramas();
  const { salones } = useSalones();
  const {
    programaciones, asignaturas, docentes,
    loading, error,
    selectedPrograma, setSelectedPrograma,
    selectedNivel, setSelectedNivel,
    grupos, selectedGrupo, setSelectedGrupo,
    niveles, totalProgramadas,
    deleteProgramacion,
    deleteBloque,
    editarBloque,
    createProgramacion,
    updateProgramacion,
    moverBloque,
    generarCalendario,
    generarTodo,
    clearSemestre,
  } = useCalendarioViewModel();

  const [toast, setToast] = useState<ToastInfo>({ message: '', visible: false });
  const [alertDialog, setAlertDialog] = useState<{ open: boolean; title: string; message: string }>({ open: false, title: '', message: '' });
  const [confirmState, setConfirmState] = useState<{ open: boolean; title: string; message: string; onConfirm: () => void }>({ open: false, title: '', message: '', onConfirm: () => {} });
  const [generating, setGenerating] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [exportingXls, setExportingXls] = useState(false);
  const [exportingTodos, setExportingTodos] = useState<string | null>(null);

  // Modal programacion state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [prefilledDia, setPrefilledDia] = useState<DiaSemana | null>(null);
  const [prefilledHoraInicio, setPrefilledHoraInicio] = useState<HoraValida | null>(null);
  const [prefilledHoraFin, setPrefilledHoraFin] = useState<HoraValida | null>(null);
  const [editingProg, setEditingProg] = useState<Programacion | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  // Modal generar calendario
  const [isGenerarModalOpen, setIsGenerarModalOpen] = useState(false);

  // Card action dropdown state
  const [actionProg, setActionProg] = useState<Programacion | null>(null);
  const [dropdownPos, setDropdownPos] = useState({ x: 0, y: 0 });
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!actionProg) return;
    const handleClick = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setActionProg(null);
      }
    };
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, [actionProg]);

  const showToast = (msg: string) => {
    setToast({ message: msg, visible: true });
    setTimeout(() => setToast({ message: '', visible: false }), 5000);
  };

  const handleCardClick = (prog: Programacion, event: React.MouseEvent) => {
    setDropdownPos({ x: event.clientX, y: event.clientY });
    setActionProg(prog);
  };

  const handleMove = async (movimientos: { id: number; dia_semana: string; hora_inicio: string; hora_fin: string }[] | null) => {
    if (!movimientos) {
      showToast('No hay espacio para reacomodar ahí');
      return;
    }
    try {
      await moverBloque(movimientos);
      showToast('Bloque reubicado');
    } catch (err: any) {
      showToast(`Error: ${err.response?.data?.detail || err.message}`);
    }
  };

  const handleSlotSelect = (dia: DiaSemana, horaInicio: HoraValida, horaFin: HoraValida) => {
    setPrefilledDia(dia);
    setPrefilledHoraInicio(horaInicio);
    setPrefilledHoraFin(horaFin);
    setEditingProg(null);
    setSaveError(null);
    setIsModalOpen(true);
  };

  const handleOpenAddModal = () => {
    setPrefilledDia(null);
    setPrefilledHoraInicio(null);
    setPrefilledHoraFin(null);
    setEditingProg(null);
    setSaveError(null);
    setIsModalOpen(true);
  };

  const handleEditProg = (prog: Programacion) => {
    setActionProg(null);
    setEditingProg(prog);
    setPrefilledDia(null);
    setPrefilledHoraInicio(null);
    setPrefilledHoraFin(null);
    setSaveError(null);
    setIsModalOpen(true);
  };

  const handleDeleteProg = async (prog: Programacion) => {
    setActionProg(null);
    const ids = prog._memberIds && prog._memberIds.length ? prog._memberIds : [prog.id];
    deleteBloque(ids)
      .then(() => showToast('Programación eliminada'))
      .catch(err => showToast(`Error: ${err.response?.data?.detail || err.message}`));
  };

  const handleSaveProgramacion = async (data: {
    dia: DiaSemana;
    hora_inicio: HoraValida;
    hora_fin: HoraValida;
    asignatura_id: number;
    docente_id?: number;
    salon_id?: number;
  }) => {
    setSaveError(null);

    // Validate hour limit before creating (not when editing)
    if (!editingProg) {
      const asig = asignaturas.find(a => a.id === data.asignatura_id);
      if (asig && (asig.horas_programadas ?? 0) >= asig.horas) {
        setAlertDialog({
          open: true,
          title: 'Límite de horas alcanzado',
          message: `"${asig.nombre}" ya tiene las ${asig.horas} horas semanales completamente programadas. Para añadir más horas, edita el campo "Horas/sem" de esta asignatura en la sección de Asignaturas.`,
        });
        return;
      }
    }

    try {
      if (editingProg) {
        const ids = editingProg._memberIds && editingProg._memberIds.length ? editingProg._memberIds : [editingProg.id];
        await editarBloque(ids, {
          dia_semana: data.dia,
          hora_inicio: data.hora_inicio,
          hora_fin: data.hora_fin,
          docente_id: data.docente_id,
          salon_id: data.salon_id,
        });
        showToast('Programación actualizada');
      } else {
        await createProgramacion({
          asignatura_id: data.asignatura_id,
          docente_id: data.docente_id,
          dia_semana: data.dia,
          hora_inicio: data.hora_inicio,
          hora_fin: data.hora_fin,
          salon_id: data.salon_id,
        });
        showToast('Programación creada');
      }
      setIsModalOpen(false);
      setEditingProg(null);
    } catch (err: any) {
      setSaveError(err.response?.data?.detail || err.message || 'Error al guardar programación');
    }
  };

  const handleGenerar = async (restriccion: string) => {
    setGenerating(true);
    try {
      const result = await generarCalendario(restriccion);
      setIsGenerarModalOpen(false);
      showToast(`${result.mensaje}${result.errores.length ? ` (${result.errores.length} errores ignorados)` : ''}`);
    } finally {
      setGenerating(false);
    }
  };

  const handleGenerarTodo = async (restriccion: string) => {
    setGenerating(true);
    try {
      const result = await generarTodo(restriccion);
      setIsGenerarModalOpen(false);
      showToast(`${result.mensaje}${result.total_errores.length ? ` (${result.total_errores.length} errores ignorados)` : ''}`);
    } finally {
      setGenerating(false);
    }
  };

  const programaLabel = label(selectedPrograma);
  const sinDatos = !loading && (grupos.length === 0 || asignaturas.length === 0);

  const handleExportPDF = async () => {
    setExporting(true);
    try {
      await exportHorarioPDF(programaciones, selectedPrograma, selectedNivel, programaLabel, '2025-2', selectedGrupo?.letra ?? 'A');
    } finally {
      setExporting(false);
    }
  };

  const handleExportExcel = async () => {
    if (!selectedGrupo) return;
    setExportingXls(true);
    try {
      const blob = await ProgramacionRepository.exportExcel(selectedPrograma, selectedNivel, selectedGrupo.letra);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `horario-${selectedPrograma}-sem${selectedNivel}${selectedGrupo.letra}.xlsx`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err: any) {
      showToast(`Error: ${err.response?.data?.detail || err.message}`);
    } finally {
      setExportingXls(false);
    }
  };

  const handleExportTodos = async (prog: string, label: string) => {
    setExportingTodos(prog);
    try {
      await exportTodosSemestresPDF(prog, label);
    } finally {
      setExportingTodos(null);
    }
  };

  if (loading && programaciones.length === 0) {
    return (
      <div className="flex min-h-[65vh] w-full items-center justify-center">
        <div className="h-14 w-14 animate-spin rounded-full border-4 border-gris10 border-t-secundario"></div>
      </div>
    );
  }

  return (
    <div className="flex h-full w-full flex-col p-6 gap-6 overflow-auto bg-[#F9FAFB]">
      <div className="flex flex-1 flex-col gap-6 w-full xl:max-w-7xl mx-auto">

        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-extrabold text-secundario capitalize">
              Programación — {programaLabel}
            </h1>
            <p className="text-body font-medium text-gris50">
              {totalProgramadas} asignaturas programadas
            </p>
          </div>
          <div className="flex gap-3">
            <button
              onClick={() => setConfirmState({
                open: true,
                title: `¿Limpiar semestre ${selectedNivel}${selectedGrupo?.letra ?? ''}?`,
                message: `Se eliminarán TODAS las programaciones del semestre ${selectedNivel} grupo ${selectedGrupo?.letra ?? ''}. Esta acción no se puede deshacer.`,
                onConfirm: async () => {
                  setConfirmState(s => ({ ...s, open: false }));
                  try {
                    const r = await clearSemestre();
                    showToast(r.mensaje);
                  } catch (err: any) {
                    showToast(`Error: ${err.response?.data?.detail || err.message}`);
                  }
                },
              })}
              disabled={programaciones.length === 0}
              className="flex items-center gap-2 rounded-lg border-2 border-negado/40 bg-blanco px-4 py-3 transition-all duration-150 hover:bg-negado/5 hover:border-negado hover:-translate-y-px shadow-sm disabled:opacity-40 disabled:cursor-not-allowed"
              title="Limpiar horario del semestre actual"
            >
              <Trash2 className="h-5 w-5 text-negado" />
              <span className="font-semibold text-negado">Limpiar semestre</span>
            </button>
            <button
              onClick={handleExportPDF}
              disabled={exporting || programaciones.length === 0}
              className="flex items-center gap-2 rounded-lg border-2 border-gris10 bg-blanco px-4 py-3 transition-all duration-150 hover:bg-gris10 hover:-translate-y-px shadow-sm disabled:opacity-40 disabled:cursor-not-allowed"
              title="Exportar horario a PDF"
            >
              {exporting
                ? <div className="h-5 w-5 animate-spin rounded-full border-2 border-gris50 border-t-transparent" />
                : <FileDown className="h-5 w-5 text-gris50" />
              }
              <span className="font-semibold text-gris50">{exporting ? 'Exportando...' : 'Exportar PDF'}</span>
            </button>
            <button
              onClick={handleExportExcel}
              disabled={exportingXls || programaciones.length === 0}
              className="flex items-center gap-2 rounded-lg border-2 border-gris10 bg-blanco px-4 py-3 transition-all duration-150 hover:bg-gris10 hover:-translate-y-px shadow-sm disabled:opacity-40 disabled:cursor-not-allowed"
              title="Exportar horario a Excel"
            >
              {exportingXls
                ? <div className="h-5 w-5 animate-spin rounded-full border-2 border-gris50 border-t-transparent" />
                : <FileSpreadsheet className="h-5 w-5 text-aceptado" />
              }
              <span className="font-semibold text-gris50">{exportingXls ? 'Exportando...' : 'Exportar Excel'}</span>
            </button>
            <button
              onClick={() => setIsGenerarModalOpen(true)}
              disabled={generating || sinDatos}
              className="flex items-center gap-2 rounded-lg border-2 border-secundario bg-blanco px-4 py-3 transition hover:bg-gris10/30 shadow-md disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {generating
                ? <div className="h-5 w-5 animate-spin rounded-full border-2 border-secundario border-t-transparent" />
                : <Zap className="h-5 w-5 text-secundario" />
              }
              <span className="font-semibold text-secundario">{generating ? 'Generando...' : 'Generar automáticamente'}</span>
            </button>
            <button
              onClick={handleOpenAddModal}
              disabled={sinDatos}
              className="flex items-center gap-2 rounded-lg bg-primario px-4 py-3 text-white transition hover:opacity-90 shadow-md disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <Plus className="h-5 w-5" />
              <span className="font-semibold">Añadir programación</span>
            </button>
          </div>
        </div>

        {error && (
          <div className="rounded-xl border border-negado/30 bg-negado/5 p-4 text-sm font-semibold text-negado">
            {error}
          </div>
        )}

        {/* Filters */}
        <div className="flex flex-wrap items-center gap-4 rounded-2xl border border-gris10 bg-white p-3">
          <div className="flex items-center gap-2">
            <span className="text-xs font-medium text-gris50">Programa:</span>
            <div className="relative">
              <select
                value={selectedPrograma}
                onChange={(e) => setSelectedPrograma(e.target.value)}
                className="appearance-none rounded-lg border border-gris30 bg-gris10 px-4 py-1.5 pr-8 text-xs font-medium text-secundario outline-none focus:border-primario"
              >
                {programas.map(p => (
                  <option key={p.codigo} value={p.codigo}>{p.nombre}</option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute right-2 top-1/2 h-4 w-4 -translate-y-1/2 text-secundario" />
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-medium text-gris50">Semestre:</span>
            <div className="relative">
              <select
                value={selectedNivel}
                onChange={(e) => setSelectedNivel(Number(e.target.value))}
                className="appearance-none rounded-lg border border-gris30 bg-gris10 px-4 py-1.5 pr-8 text-xs font-medium text-secundario outline-none focus:border-primario"
              >
                {niveles.map(n => (
                  <option key={n} value={n}>Semestre {n}</option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute right-2 top-1/2 h-4 w-4 -translate-y-1/2 text-secundario" />
            </div>
          </div>

          {/* Group selector */}
          {grupos.length > 0 && (
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs font-semibold text-gris50">Grupo:</span>
              {grupos.map(g => (
                <button
                  key={g.id}
                  onClick={() => setSelectedGrupo(g)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-bold transition-colors border ${
                    selectedGrupo?.id === g.id
                      ? 'bg-primario text-white border-primario'
                      : 'bg-white text-secundario border-gris10 hover:border-primario hover:text-primario'
                  }`}
                >
                  {selectedNivel}{g.letra}
                </button>
              ))}
            </div>
          )}

          {/* Export todos buttons */}
          <div className="ml-auto flex items-center gap-2">
            <span className="text-xs font-medium text-gris50 hidden sm:block">Exportar todos:</span>
            {programas.map(p => {
              const prog = p.codigo;
              const busy = exportingTodos === prog;
              return (
                <button
                  key={prog}
                  onClick={() => handleExportTodos(prog, p.nombre)}
                  disabled={!!exportingTodos}
                  className="flex items-center gap-1.5 rounded-lg border border-gris10 bg-gris10/60 px-3 py-1.5
                             text-xs font-semibold text-gris50
                             transition-all duration-150 hover:bg-gris10 hover:text-secundario
                             disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  {busy
                    ? <div className="h-3 w-3 animate-spin rounded-full border-2 border-gris30 border-t-transparent" />
                    : <FileDown className="h-3.5 w-3.5" />
                  }
                  {p.nombre}
                </button>
              );
            })}
          </div>
        </div>

        <div className="rounded-2xl border border-gris10 bg-white p-4 flex flex-col gap-4 flex-1 overflow-hidden">
          <div>
            <h2 className="text-base font-extrabold text-secundario">
              Horario — {programaLabel}
            </h2>
            <p className="text-xs font-medium text-gris50">
              Semestre {selectedNivel} — {totalProgramadas} clases programadas
            </p>
          </div>

          <div className="flex-1 overflow-auto">
            {loading ? (
              <div className="flex items-center justify-center h-60">
                <div className="h-10 w-10 animate-spin rounded-full border-4 border-gris10 border-t-secundario"></div>
              </div>
            ) : sinDatos ? (
              <div className="flex h-full min-h-[320px] flex-col items-center justify-center gap-3 rounded-xl bg-gris10/40 p-8 text-center">
                <CalendarOff className="h-12 w-12 text-gris30" />
                <p className="text-base font-bold text-secundario">Aún no hay datos para programar</p>
                <p className="max-w-md text-sm font-medium text-gris50">
                  Antes de programar horarios, añade asignaturas y docentes — puedes subir el Excel del pensum
                  desde el Dashboard o crearlos manualmente en sus secciones.
                </p>
              </div>
            ) : (
              <CalendarGrid
                programaciones={programaciones}
                onSlotSelect={handleSlotSelect}
                onCardClick={handleCardClick}
                onMove={handleMove}
                programaColor={color}
              />
            )}
          </div>
        </div>

        <RestriccionesPanel />
      </div>

      {/* Card action dropdown */}
      {actionProg && (
        <div className="fixed inset-0 z-40" onMouseDown={() => setActionProg(null)} />
      )}
      {actionProg && (
        <div
          ref={dropdownRef}
          className="fixed z-50 rounded-xl border border-gris10 bg-white shadow-xl p-1 min-w-[140px]"
          style={{ top: dropdownPos.y, left: dropdownPos.x }}
        >
          <button
            onClick={() => handleEditProg(actionProg)}
            className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold text-secundario hover:bg-gris10 transition-colors"
          >
            Editar
          </button>
          <button
            onClick={() => handleDeleteProg(actionProg)}
            className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold text-negado hover:bg-negado/10 transition-colors"
          >
            Eliminar
          </button>
        </div>
      )}

      {toast.visible && (
        <div className="fixed bottom-6 left-1/2 z-50 -translate-x-1/2 flex items-center gap-3 rounded-xl border border-aceptado/30 bg-white px-5 py-3 shadow-xl animate-slide-up">
          <div className="h-2 w-2 rounded-full bg-aceptado flex-shrink-0" />
          <span className="text-sm font-semibold text-secundario whitespace-nowrap">{toast.message}</span>
          <button
            onClick={() => setToast({ message: '', visible: false })}
            className="ml-1 rounded-md p-0.5 text-gris30 hover:bg-gris10 hover:text-gris50 transition-colors"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      <ProgramacionModal
        isOpen={isModalOpen}
        onClose={() => { setIsModalOpen(false); setEditingProg(null); setSaveError(null); }}
        onSave={handleSaveProgramacion}
        asignaturas={asignaturas}
        docentes={docentes}
        salones={salones}
        selectedPrograma={selectedPrograma}
        selectedNivel={selectedNivel}
        selectedGrupoLetra={selectedGrupo?.letra}
        prefilledDia={prefilledDia}
        prefilledHoraInicio={prefilledHoraInicio}
        prefilledHoraFin={prefilledHoraFin}
        programacionInicial={editingProg}
        externalError={saveError}
      />

      <GenerarCalendarioModal
        isOpen={isGenerarModalOpen}
        onClose={() => setIsGenerarModalOpen(false)}
        onGenerar={handleGenerar}
        onGenerarTodo={handleGenerarTodo}
        programaLabel={programaLabel}
        nivel={selectedNivel}
      />

      <ConfirmDialog
        isOpen={confirmState.open}
        title={confirmState.title}
        message={confirmState.message}
        confirmText="Eliminar"
        variant="danger"
        onConfirm={confirmState.onConfirm}
        onCancel={() => setConfirmState(s => ({ ...s, open: false }))}
      />

      <AlertDialog
        isOpen={alertDialog.open}
        title={alertDialog.title}
        message={alertDialog.message}
        variant="error"
        onClose={() => setAlertDialog({ open: false, title: '', message: '' })}
      />
    </div>
  );
};

export default CalendarioPage;
