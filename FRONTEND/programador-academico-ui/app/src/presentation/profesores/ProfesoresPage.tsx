import React, { useState, useRef, useEffect } from 'react';
import { Search, Mail, Plus, Send, Zap, SlidersHorizontal } from 'lucide-react';
import { useProfesoresViewModel } from './useProfesoresViewModel';
import { DocenteTable } from './components/DocenteTable';
import { DocenteModal } from './components/DocenteModal';
import { CalendarGrid } from '../calendario/components/CalendarGrid';
import { ProgramacionModal } from '../calendario/components/ProgramacionModal';
import { RestriccionesPanel } from '../calendario/components/RestriccionesPanel';
import { ProgramacionRepository } from '../../infrastructure/repositories/programacion.repository';
import { Docente } from '../../core/entities/profesor.entity';
import { Asignatura } from '../../core/entities/asignatura.entity';
import { getDocentePDFBase64 } from './utils/exportDocentePDF';
import api from '../../infrastructure/api/api';
import { Programacion, DiaSemana, HoraValida } from '../../core/entities/programacion.entity';
import { ConfirmDialog, AlertDialog } from '../../shared/components/AppDialog';
import { FiltrosDialog, FiltroGrupo } from '../../shared/components/FiltrosDialog';
import { DetailDialog } from '../../shared/components/DetailDialog';
import { AsignaturaRepository } from '../../infrastructure/repositories/asignatura.repository';
import { useProgramas } from '../../shared/hooks/useProgramas';

type AlertState = { open: boolean; title: string; message: string; variant: 'success' | 'error' | 'info' };
type ConfirmState = { open: boolean; title: string; message: string; onConfirm: () => void };

const CLOSED_ALERT: AlertState = { open: false, title: '', message: '', variant: 'info' };
const CLOSED_CONFIRM: ConfirmState = { open: false, title: '', message: '', onConfirm: () => {} };

const ProfesoresPage: React.FC = () => {
  const {
    docentes, search, setSearch, selectedDocente,
    setSelectedDocente, loading,
    horario,
    refreshDocentes,
    refreshHorario,
    createDocente,
    updateDocente,
    deleteDocente,
  } = useProfesoresViewModel();

  const { label, color } = useProgramas();
  const programaLabel = (codigo: string) => (codigo === 'mixto' ? 'Mixto' : label(codigo));

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [tipoFormulario, setTipoFormulario] = useState<'Crear' | 'Editar'>('Crear');
  const [docenteEditar, setDocenteEditar] = useState<Docente | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [progreso, setProgreso] = useState<{ actual: number; total: number } | null>(null);
  const [alertState, setAlertState] = useState<AlertState>(CLOSED_ALERT);
  const [confirmState, setConfirmState] = useState<ConfirmState>(CLOSED_CONFIRM);

  const [generandoDoc, setGenerandoDoc] = useState(false);
  const [generandoTodos, setGenerandoTodos] = useState(false);
  const [actionProg, setActionProg] = useState<Programacion | null>(null);
  const [dropdownPos, setDropdownPos] = useState({ x: 0, y: 0 });
  const dropdownRef = useRef<HTMLDivElement>(null);

  const [filtrosOpen, setFiltrosOpen] = useState(false);
  const [filtros, setFiltros] = useState<Record<string, string>>({ programa: '' });
  const [detalle, setDetalle] = useState<Docente | null>(null);

  // Asignaturas (para añadir clase manual al calendario del docente)
  const [asignaturasAll, setAsignaturasAll] = useState<Asignatura[]>([]);
  const [addOpen, setAddOpen] = useState(false);
  const [addDia, setAddDia] = useState<DiaSemana | null>(null);
  const [addHoraInicio, setAddHoraInicio] = useState<HoraValida | null>(null);
  const [addHoraFin, setAddHoraFin] = useState<HoraValida | null>(null);
  const [addError, setAddError] = useState<string | null>(null);

  // Refresca la lista de asignaturas (con horas_programadas actualizadas). Se llama tras
  // cada mutación para que los badges "faltan Xh" y "asignaturas del docente" no queden viejos.
  const refreshAsignaturas = async () => {
    try {
      const data = await AsignaturaRepository.getAsignaturas();
      setAsignaturasAll(Array.isArray(data) ? data : []);
    } catch {
      setAsignaturasAll([]);
    }
  };

  useEffect(() => { refreshAsignaturas(); }, []);

  const filtroGrupos: FiltroGrupo[] = React.useMemo(() => {
    const programas = Array.from(new Set(docentes.map(d => d.programa))).sort();
    return [{ key: 'programa', label: 'Programa', options: programas.map(p => ({ value: p, label: programaLabel(p) })) }];
  }, [docentes]);

  const filtrosActivos = Object.values(filtros).filter(Boolean).length;
  const displayedDocentes = docentes.filter(d => !filtros.programa || d.programa === filtros.programa);

  const asignaturasDelDocente = selectedDocente
    ? asignaturasAll.filter(a => a.docente_id === selectedDocente.id)
    : [];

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

  const showAlert = (title: string, message: string, variant: AlertState['variant'] = 'info') =>
    setAlertState({ open: true, title, message, variant });

  const showConfirm = (title: string, message: string, onConfirm: () => void) =>
    setConfirmState({ open: true, title, message, onConfirm });

  const handleOpenModalCrear = () => {
    setTipoFormulario('Crear');
    setDocenteEditar(null);
    setIsModalOpen(true);
  };

  const handleOpenModalEditar = (docente: Docente) => {
    setTipoFormulario('Editar');
    setDocenteEditar(docente);
    setIsModalOpen(true);
  };

  const handleDeleteDocente = (docente: Docente) => {
    showConfirm(
      'Eliminar docente',
      `¿Estás seguro de eliminar a ${docente.nombre}? Esta acción no se puede deshacer.`,
      async () => {
        setConfirmState(CLOSED_CONFIRM);
        try {
          await deleteDocente(docente.id);
        } catch (err: any) {
          showAlert('Error al eliminar', err.message || 'No se pudo eliminar el docente.', 'error');
        }
      },
    );
  };

  const handleCardClick = (prog: Programacion, event: React.MouseEvent) => {
    setDropdownPos({ x: event.clientX, y: event.clientY });
    setActionProg(prog);
  };

  const handleSlotSelect = (dia: DiaSemana, horaInicio: HoraValida, horaFin: HoraValida) => {
    if (!selectedDocente) return;
    if (asignaturasDelDocente.length === 0) {
      showAlert('Sin asignaturas', `${selectedDocente.nombre} no tiene asignaturas asignadas. Asígnale materias en la sección Asignaturas para poder programarlas.`, 'info');
      return;
    }
    setAddDia(dia);
    setAddHoraInicio(horaInicio);
    setAddHoraFin(horaFin);
    setAddError(null);
    setAddOpen(true);
  };

  const handleMoveDoc = async (movimientos: { id: number; dia_semana: string; hora_inicio: string; hora_fin: string }[] | null) => {
    if (!movimientos) {
      showAlert('Sin espacio', 'No hay espacio para reacomodar el bloque ahí.', 'info');
      return;
    }
    try {
      await ProgramacionRepository.moverBloque(movimientos);
      await Promise.all([refreshHorario(), refreshDocentes(), refreshAsignaturas()]);
    } catch (err: any) {
      showAlert('No se pudo mover', err.response?.data?.detail || err.message, 'error');
    }
  };

  const handleSaveClaseDocente = async (data: {
    dia: DiaSemana; hora_inicio: HoraValida; hora_fin: HoraValida; asignatura_id: number; docente_id?: number;
  }) => {
    if (!selectedDocente) return;
    setAddError(null);
    const asig = asignaturasDelDocente.find(a => a.id === data.asignatura_id);
    try {
      await ProgramacionRepository.create({
        asignatura_id: data.asignatura_id,
        docente_id: selectedDocente.id,
        dia_semana: data.dia,
        hora_inicio: data.hora_inicio,
        hora_fin: data.hora_fin,
        grupo_letra: asig?.grupo,
      });
      await Promise.all([refreshHorario(), refreshDocentes(), refreshAsignaturas()]);
      setAddOpen(false);
    } catch (err: any) {
      setAddError(err.response?.data?.detail || err.message || 'Error al guardar');
    }
  };

  const handleDeleteProg = (prog: Programacion) => {
    setActionProg(null);
    showConfirm(
      'Eliminar programación',
      `¿Eliminar "${prog.asignatura.nombre}" del ${prog.dia_semana} a las ${prog.hora_inicio}?`,
      async () => {
        setConfirmState(CLOSED_CONFIRM);
        try {
          const ids = prog._memberIds && prog._memberIds.length ? prog._memberIds : [prog.id];
          await ProgramacionRepository.deleteMany(ids);
          await Promise.all([refreshHorario(), refreshDocentes(), refreshAsignaturas()]);
        } catch (err: any) {
          showAlert('Error al eliminar', err.response?.data?.detail || err.message, 'error');
        }
      },
    );
  };

  const handleGenerarDocente = async () => {
    if (!selectedDocente) return;
    setGenerandoDoc(true);
    try {
      const r = await ProgramacionRepository.generarDocente(selectedDocente.id);
      await Promise.all([refreshHorario(), refreshDocentes()]);
      showAlert(
        r.errores.length ? 'Generado con avisos' : 'Horario generado',
        r.errores.length ? `${r.mensaje}\n\n${r.errores.join('\n')}` : r.mensaje,
        r.errores.length ? 'info' : 'success',
      );
    } catch (err: any) {
      showAlert('Error al generar', err.response?.data?.detail || err.message, 'error');
    } finally {
      setGenerandoDoc(false);
    }
  };

  const handleGenerarTodosDocentes = () => {
    showConfirm(
      'Generar horarios de todos los docentes',
      'Se programarán con IA las asignaturas pendientes de cada docente, respetando los horarios ya existentes. ¿Continuar?',
      async () => {
        setConfirmState(CLOSED_CONFIRM);
        setGenerandoTodos(true);
        try {
          const r = await ProgramacionRepository.generarDocentesTodos();
          await Promise.all([refreshHorario(), refreshDocentes()]);
          showAlert(
            r.total_errores.length ? 'Generado con avisos' : 'Horarios generados',
            r.total_errores.length ? `${r.mensaje}\n\n${r.total_errores.join('\n')}` : r.mensaje,
            r.total_errores.length ? 'info' : 'success',
          );
        } catch (err: any) {
          showAlert('Error al generar', err.response?.data?.detail || err.message, 'error');
        } finally {
          setGenerandoTodos(false);
        }
      },
    );
  };

  const handleEnviarHorarios = () => {
    const incompletos = docentes.filter(d => (d.horas_programadas ?? 0) < (d.horas_display ?? 0));
    const mensaje = incompletos.length > 0
      ? `Los siguientes docentes aún no tienen todas sus horas programadas: ${incompletos.map(d => `${d.nombre} (${d.horas_programadas ?? 0}/${d.horas_display}h)`).join(', ')}.\n\n¿Desea enviar los horarios de todas formas?`
      : 'Se generará un PDF personalizado para cada docente y se enviará a su correo. ¿Continuar?';

    showConfirm(
      incompletos.length > 0 ? 'Horarios incompletos — ¿continuar?' : 'Enviar horarios a docentes',
      mensaje,
      async () => {
        setConfirmState(CLOSED_CONFIRM);
        setEnviando(true);
        setProgreso(null);
        const errores: string[] = [];
        try {
          const [{ data: allProgs }, { data: todosDocentes }] = await Promise.all([
            api.get('/programacion/'),
            api.get('/docentes/'),
          ]);
          const progs: Programacion[] = Array.isArray(allProgs) ? allProgs : (allProgs.results ?? []);
          const byDocente = new Map<number, Programacion[]>();
          for (const p of progs) {
            if (!p.docente?.id) continue;
            const arr = byDocente.get(p.docente.id) ?? [];
            arr.push(p);
            byDocente.set(p.docente.id, arr);
          }
          const conClases = (todosDocentes as Docente[]).filter(d => byDocente.has(d.id) && d.correo);
          setProgreso({ actual: 0, total: conClases.length });
          for (let i = 0; i < conClases.length; i++) {
            const doc = conClases[i];
            const docProgs = byDocente.get(doc.id)!;
            try {
              const pdf_base64 = await getDocentePDFBase64(docProgs, doc.nombre);
              await api.post('/email/enviar-horario-docente', { correo: doc.correo, nombre: doc.nombre, pdf_base64 });
            } catch {
              errores.push(doc.nombre);
            }
            setProgreso({ actual: i + 1, total: conClases.length });
          }
          if (errores.length) {
            showAlert(
              'Envío completado con errores',
              `Se enviaron ${conClases.length - errores.length}/${conClases.length} horarios.\nFallaron: ${errores.join(', ')}`,
              'error',
            );
          } else {
            showAlert(
              'Horarios enviados',
              `Se enviaron ${conClases.length} horario${conClases.length !== 1 ? 's' : ''} correctamente.`,
              'success',
            );
          }
        } catch (err: any) {
          showAlert('Error', err.response?.data?.detail || err.message, 'error');
        } finally {
          setEnviando(false);
          setProgreso(null);
        }
      },
    );
  };

  const handleSaveDocente = async (docentedata: Partial<Docente>, asignaturaIds?: number[]) => {
    try {
      if (tipoFormulario === 'Editar' && docentedata.id) {
        const { id, ...data } = docentedata;
        await updateDocente(id, data);
      } else {
        const created = await createDocente({
          nombre: docentedata.nombre!,
          correo: docentedata.correo!,
          limite_horas: docentedata.limite_horas ?? null,
          observacion: docentedata.observacion,
        });
        if (asignaturaIds && asignaturaIds.length > 0 && created.id) {
          await Promise.all(
            asignaturaIds.map(asigId => AsignaturaRepository.update(asigId, { docente_id: created.id }))
          );
        }
      }
      await refreshAsignaturas();
      setIsModalOpen(false);
    } catch (err: any) {
      showAlert('Error al guardar', err.message || 'No se pudo guardar el docente.', 'error');
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-[65vh] w-full items-center justify-center">
        <div className="h-14 w-14 animate-spin rounded-full border-4 border-[#E5E7EB] border-t-[#000000]"></div>
      </div>
    );
  }

  return (
    <div className="flex h-full w-full flex-col p-6 2xl:flex-row 2xl:items-start 2xl:justify-center gap-6 overflow-auto bg-[#F9FAFB]">
      <div className="flex flex-1 flex-col gap-6 w-full xl:max-w-7xl">

        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-extrabold text-secundario">Docentes</h1>
            <p className="text-body font-medium text-gris50">Todos los docentes registrados</p>
          </div>
          <div className="flex gap-3">
            <button
              onClick={handleEnviarHorarios}
              disabled={enviando}
              className="flex items-center gap-2 rounded-lg border-2 border-gris10 bg-blanco px-4 py-3 transition-all duration-150 hover:bg-gris10 hover:-translate-y-px shadow-sm disabled:opacity-40 disabled:cursor-not-allowed"
              title="Enviar horario PDF a cada docente por correo"
            >
              {enviando
                ? <div className="h-5 w-5 animate-spin rounded-full border-2 border-gris50 border-t-transparent" />
                : <Send className="h-5 w-5 text-gris50" />
              }
              <span className="font-semibold text-gris50">
                {progreso ? `Enviando ${progreso.actual}/${progreso.total}...` : 'Enviar horarios'}
              </span>
            </button>
            <button
              onClick={handleOpenModalCrear}
              className="flex items-center gap-2 rounded-lg bg-primario px-4 py-3 text-white transition hover:opacity-90 shadow-md"
            >
              <Plus className="h-5 w-5" />
              <span className="font-semibold">Registrar Docente</span>
            </button>
          </div>
        </div>

        <div className="flex w-full items-center gap-3">
          <div className="relative w-full md:w-[360px]">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gris30" />
            <input
              type="text"
              placeholder="Buscar docente o correo..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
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

        <div className="w-full flex-1 rounded-xl shadow-sm">
          <DocenteTable
            docentes={displayedDocentes}
            onEdit={handleOpenModalEditar}
            onDelete={handleDeleteDocente}
            onDetails={setDetalle}
            onSelect={setSelectedDocente}
            selectedId={selectedDocente?.id}
          />
        </div>

        {selectedDocente && (
          <div className="rounded-2xl border border-gris10 bg-white p-4 flex flex-col gap-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-base font-extrabold text-secundario">
                  Horario — {selectedDocente.nombre}
                </h2>
              
              </div>
              <div className="flex gap-3">
                <button
                  onClick={handleGenerarTodosDocentes}
                  disabled={generandoTodos || generandoDoc}
                  className="flex items-center gap-2 rounded-lg border-2 border-gris10 bg-blanco px-4 py-2.5 transition-all duration-150 hover:bg-gris10 hover:-translate-y-px shadow-sm disabled:opacity-40 disabled:cursor-not-allowed"
                  title="Programar con IA las asignaturas pendientes de todos los docentes"
                >
                  {generandoTodos
                    ? <div className="h-4 w-4 animate-spin rounded-full border-2 border-gris50 border-t-transparent" />
                    : <Zap className="h-4 w-4 text-gris50" />
                  }
                  <span className="text-sm font-semibold text-gris50">Generar todos</span>
                </button>
                <button
                  onClick={handleGenerarDocente}
                  disabled={generandoDoc || generandoTodos}
                  className="flex items-center gap-2 rounded-lg border-2 border-secundario bg-blanco px-4 py-2.5 transition hover:bg-gris10/30 shadow-md disabled:opacity-50 disabled:cursor-not-allowed"
                  title="Programar con IA las asignaturas pendientes de este docente"
                >
                  {generandoDoc
                    ? <div className="h-4 w-4 animate-spin rounded-full border-2 border-secundario border-t-transparent" />
                    : <Zap className="h-4 w-4 text-secundario" />
                  }
                  <span className="text-sm font-semibold text-secundario">
                    {generandoDoc ? 'Generando...' : 'Generar horario (IA)'}
                  </span>
                </button>
              </div>
            </div>

            <CalendarGrid
              programaciones={horario}
              onSlotSelect={handleSlotSelect}
              onCardClick={handleCardClick}
              onMove={handleMoveDoc}
              programaColor={color}
            />
          </div>
        )}

        <RestriccionesPanel />
      </div>

      {selectedDocente && (
        <div className="flex w-full flex-col gap-4 rounded-xl border border-gris10 bg-blanco p-6 shadow-sm xl:w-[340px] flex-shrink-0 animate-slide-in-right h-fit">
          <div className="flex items-center gap-3 border-b border-gris10 pb-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primario text-sm font-bold text-blanco shadow-sm">
              {selectedDocente.nombre.substring(0, 2).toUpperCase()}
            </div>
            <div className="flex flex-col">
              <h2 className="text-lg font-extrabold text-secundario truncate">{selectedDocente.nombre}</h2>
              <h3 className="text-sm font-bold text-gris30">Perfil Docente</h3>
            </div>
          </div>

          <div className="flex flex-col gap-3 rounded-xl bg-[#F9FAFB] border border-gris10 p-4">
            <div className="flex items-center gap-3">
              <div className="flex items-center justify-center rounded-lg border border-gris30 bg-white p-1.5 shadow-sm">
                <Mail className="h-4 w-4 text-gris50" />
              </div>
              <span className="text-sm font-medium text-gris50 truncate">{selectedDocente.correo}</span>
            </div>
          </div>
        </div>
      )}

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
            onClick={() => handleDeleteProg(actionProg)}
            className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold text-negado hover:bg-negado/10 transition-colors"
          >
            Eliminar
          </button>
        </div>
      )}

      <DocenteModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        tipoFormulario={tipoFormulario}
        docenteInicial={docenteEditar}
        onSave={handleSaveDocente}
      />

      <ConfirmDialog
        isOpen={confirmState.open}
        title={confirmState.title}
        message={confirmState.message}
        confirmText={confirmState.title.includes('Eliminar') ? 'Eliminar' : 'Confirmar'}
        variant={confirmState.title.includes('Eliminar') ? 'danger' : 'default'}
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
        onClear={() => setFiltros({ programa: '' })}
        onClose={() => setFiltrosOpen(false)}
      />

      <DetailDialog
        isOpen={!!detalle}
        title={detalle?.nombre ?? ''}
        subtitle={detalle ? `Docente — ${programaLabel(detalle.programa)}` : ''}
        fields={detalle ? [
          { label: 'Correo', value: detalle.correo, full: true },
          { label: 'Programa', value: programaLabel(detalle.programa) },
          { label: 'Horas/sem', value: `${detalle.horas_display}h${detalle.limite_horas != null ? ' (límite)' : ''}` },
          { label: 'Programadas', value: `${detalle.horas_programadas ?? 0}/${detalle.horas_display}h` },
          ...Object.entries(detalle.horas_por_programa ?? {}).map(([codigo, horas]) => ({
            label: `Horas ${programaLabel(codigo)}`,
            value: `${horas}h`,
          })),
          { label: 'Observación', value: detalle.observacion || '—', full: true },
        ] : []}
        onClose={() => setDetalle(null)}
      />

      {selectedDocente && (
        <ProgramacionModal
          isOpen={addOpen}
          onClose={() => { setAddOpen(false); setAddError(null); }}
          onSave={handleSaveClaseDocente}
          asignaturas={asignaturasDelDocente}
          asignaturasFiltradas={asignaturasDelDocente}
          docentes={docentes}
          selectedPrograma={selectedDocente.programa}
          selectedNivel={0}
          lockedDocente={selectedDocente}
          prefilledDia={addDia}
          prefilledHoraInicio={addHoraInicio}
          prefilledHoraFin={addHoraFin}
          externalError={addError}
        />
      )}
    </div>
  );
};

export default ProfesoresPage;
