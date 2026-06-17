import React, { useState, useEffect } from 'react';
import { Search, Plus, Check } from 'lucide-react';
import { Docente } from '../../../core/entities/profesor.entity';
import { Asignatura } from '../../../core/entities/asignatura.entity';
import { AsignaturaRepository } from '../../../infrastructure/repositories/asignatura.repository';
import { BaseModal } from '../../../shared/components/BaseModal';
import { useProgramas } from '../../../shared/hooks/useProgramas';

function hexToRgba(hex: string, a: number) {
  const h = hex.replace('#', '');
  const r = parseInt(h.slice(0, 2), 16), g = parseInt(h.slice(2, 4), 16), b = parseInt(h.slice(4, 6), 16);
  return `rgba(${r},${g},${b},${a})`;
}

interface DocenteModalProps {
  isOpen: boolean;
  onClose: () => void;
  tipoFormulario: 'Crear' | 'Editar';
  docenteInicial?: Docente | null;
  onSave: (docente: Partial<Docente>, asignaturaIds?: number[]) => Promise<void>;
}

export function DocenteModal({ isOpen, onClose, tipoFormulario, docenteInicial, onSave }: DocenteModalProps) {
  const { programas, label, color } = useProgramas();
  const defaultPrograma = programas[0]?.codigo ?? 'sistemas';
  const [nombre, setNombre] = useState('');
  const [correo, setCorreo] = useState('');
  const [limiteHoras, setLimiteHoras] = useState<number | ''>('');
  const [observacion, setObservacion] = useState('');
  const [step, setStep] = useState<1 | 2>(1);
  const [saving, setSaving] = useState(false);
  const [step1Error, setStep1Error] = useState('');

  const [asignaturas, setAsignaturas] = useState<Asignatura[]>([]);
  const [loadingAsigs, setLoadingAsigs] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const [asigSearch, setAsigSearch] = useState('');
  const [showCrearAsig, setShowCrearAsig] = useState(false);
  const [creatingAsig, setCreatingAsig] = useState(false);
  const [asigError, setAsigError] = useState('');

  const [newNombre, setNewNombre] = useState('');
  const [newNivel, setNewNivel] = useState<number | ''>(1);
  const [newPrograma, setNewPrograma] = useState<string>(defaultPrograma);
  const [newGrupo, setNewGrupo] = useState('');
  const [newCreditos, setNewCreditos] = useState<number | ''>(3);
  const [newHoras, setNewHoras] = useState<number | ''>(3);

  useEffect(() => {
    if (isOpen) {
      setStep(1);
      setSelectedIds(new Set());
      setAsigSearch('');
      setShowCrearAsig(false);
      setAsignaturas([]);
      setAsigError('');
      setStep1Error('');
      if (docenteInicial && tipoFormulario === 'Editar') {
        setNombre(docenteInicial.nombre || '');
        setCorreo(docenteInicial.correo || '');
        setLimiteHoras(docenteInicial.limite_horas ?? '');
        setObservacion(docenteInicial.observacion || '');
      } else {
        setNombre('');
        setCorreo('');
        setLimiteHoras('');
        setObservacion('');
      }
    }
  }, [isOpen, docenteInicial, tipoFormulario]);

  const goToStep2 = () => {
    if (!nombre.trim() || !correo.trim()) {
      setStep1Error('Nombre y correo son obligatorios.');
      return;
    }
    setStep1Error('');
    setLoadingAsigs(true);
    setStep(2);
    AsignaturaRepository.getAsignaturas()
      .then((data: any) => {
        const list: Asignatura[] = Array.isArray(data) ? data : [];
        setAsignaturas(list.filter(a => !a.docente_id));
      })
      .catch(() => setAsignaturas([]))
      .finally(() => setLoadingAsigs(false));
  };

  const toggleAsignatura = (id: number) => {
    setSelectedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };

  const handleCreateAsig = async () => {
    if (!newNombre.trim()) return;
    setCreatingAsig(true);
    setAsigError('');
    try {
      const created = await AsignaturaRepository.create({
        nombre: newNombre.trim(),
        nivel: Number(newNivel) || 1,
        programa: newPrograma,
        programas: [newPrograma],
        grupo: newGrupo.trim() || 'A',
        creditos: Number(newCreditos) || 3,
        horas: Number(newHoras) || 3,
      });
      if (created.id) {
        setAsignaturas(prev => [...prev, created]);
        setSelectedIds(prev => { const s = new Set(prev); s.add(created.id!); return s; });
      }
      setShowCrearAsig(false);
      setNewNombre(''); setNewNivel(1); setNewPrograma(defaultPrograma);
      setNewGrupo(''); setNewCreditos(3); setNewHoras(3);
    } catch (err: any) {
      setAsigError(err?.response?.data?.detail || 'No se pudo crear la materia.');
    } finally {
      setCreatingAsig(false);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await onSave(
        {
          id: docenteInicial?.id,
          nombre,
          correo,
          limite_horas: limiteHoras !== '' ? Number(limiteHoras) : null,
          observacion: observacion || undefined,
        },
        tipoFormulario === 'Crear' ? Array.from(selectedIds) : undefined,
      );
    } finally {
      setSaving(false);
    }
  };

  const filteredAsigs = asignaturas.filter(a =>
    a.nombre.toLowerCase().includes(asigSearch.toLowerCase()) ||
    (a.grupo || '').toLowerCase().includes(asigSearch.toLowerCase())
  );

  const inputClass = 'w-full h-[37px] rounded-lg border-2 border-[#D9D9D9] px-4 py-2 text-sm font-bold text-gris50 outline-none focus:border-primario';
  const selectClass = 'w-full rounded-lg border-2 border-[#D9D9D9] px-4 py-[9px] text-sm font-bold text-gris50 outline-none focus:border-primario bg-white';

  const step1Content = (
    <>
      {step1Error && (
        <div className="rounded-lg bg-negado/10 border border-negado px-3 py-2 text-xs font-semibold text-negado">
          {step1Error}
        </div>
      )}
      <div className="flex flex-col gap-2">
        <label className="text-sm font-bold text-secundario">Nombre completo</label>
        <input type="text" value={nombre} onChange={e => setNombre(e.target.value)}
          placeholder="Ej. Juan García" className={inputClass} />
      </div>
      <div className="flex flex-col gap-2">
        <label className="text-sm font-bold text-secundario">Correo electrónico</label>
        <input type="email" value={correo} onChange={e => setCorreo(e.target.value)}
          placeholder="Ej. juan@unilibre.edu.co" className={inputClass} />
      </div>
      <div className="flex flex-col gap-2">
        <label className="text-sm font-bold text-secundario">
          Límite semanal de horas <span className="font-normal text-gris30">(opcional)</span>
        </label>
        <input type="number" min={1} value={limiteHoras}
          onChange={e => setLimiteHoras(e.target.value ? parseInt(e.target.value) : '')}
          placeholder="Se puede calcular con las horas de asignaturas asignadas"
          className={inputClass} />
      </div>
      <div className="flex flex-col gap-2">
        <label className="text-sm font-bold text-secundario">
          Observación <span className="font-normal text-gris30">(opcional)</span>
        </label>
        <input type="text" value={observacion} onChange={e => setObservacion(e.target.value)}
          placeholder="Ej. Solo disponible en la noche" className={inputClass} />
      </div>
    </>
  );

  if (tipoFormulario === 'Editar') {
    return (
      <BaseModal isOpen={isOpen} onClose={onClose} onSave={handleSave} saving={saving}
        title="Editar información docente">
        {step1Content}
      </BaseModal>
    );
  }

  const stepIndicator = (
    <div className="flex items-center gap-2 -mt-2 mb-1">
      {([1, 2] as const).map(s => (
        <div key={s} className={`flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold transition-colors ${
          step >= s ? 'bg-primario text-white' : 'bg-gris10 text-gris30'
        }`}>{s}</div>
      ))}
      <span className="text-xs text-gris50 font-medium ml-1">
        {step === 1 ? 'Información del docente' : 'Asignar materias'}
      </span>
    </div>
  );

  const step2Content = (
    <div className="flex flex-col gap-3">
      <div className="relative">
        <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-gris30" />
        <input type="text" placeholder="Buscar materia..." value={asigSearch}
          onChange={e => setAsigSearch(e.target.value)}
          className="w-full h-[37px] rounded-lg border-2 border-[#D9D9D9] pl-9 pr-4 py-2 text-sm font-bold text-gris50 outline-none focus:border-primario" />
      </div>

      <div className="flex flex-col gap-1.5 max-h-[200px] overflow-y-auto pr-1">
        {loadingAsigs ? (
          <div className="flex items-center justify-center py-8">
            <div className="h-8 w-8 animate-spin rounded-full border-4 border-gris10 border-t-primario" />
          </div>
        ) : filteredAsigs.length === 0 ? (
          <p className="py-4 text-center text-sm text-gris50 font-medium">
            {asignaturas.length === 0
              ? 'No hay materias disponibles sin docente asignado.'
              : 'No se encontraron materias.'}
          </p>
        ) : (
          filteredAsigs.map(a => {
            const sel = selectedIds.has(a.id!);
            return (
              <button key={a.id} onClick={() => toggleAsignatura(a.id!)}
                className={`flex items-center gap-3 rounded-xl border-2 px-4 py-3 text-left transition-all ${
                  sel ? 'border-primario bg-primario/5' : 'border-gris10 bg-white hover:border-gris30 hover:bg-gris10/30'
                }`}>
                <div className={`flex h-5 w-5 flex-shrink-0 items-center justify-center rounded-md border-2 transition-colors ${
                  sel ? 'border-primario bg-primario' : 'border-gris30'
                }`}>
                  {sel && <Check className="h-3 w-3 text-white" strokeWidth={3} />}
                </div>
                <div className="flex flex-1 items-center justify-between min-w-0">
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-secundario truncate">{a.nombre}</p>
                    <p className="text-xs text-gris30 font-medium">Sem. {a.nivel} · Gr. {a.grupo} · {a.horas}h/sem</p>
                  </div>
                  {a.programa === 'mixto' ? (
                    <span className="ml-2 flex-shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold bg-purple-100 text-purple-700">
                      Mix
                    </span>
                  ) : (
                    <span
                      className="ml-2 flex-shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold"
                      style={{ backgroundColor: hexToRgba(color(a.programa), 0.15), color: color(a.programa) }}
                    >
                      {label(a.programa)}
                    </span>
                  )}
                </div>
              </button>
            );
          })
        )}
      </div>

      {!showCrearAsig ? (
        <button onClick={() => { setShowCrearAsig(true); setAsigError(''); }}
          className="flex items-center gap-2 rounded-xl border-2 border-dashed border-gris30 px-4 py-2.5 text-sm font-semibold text-gris50 transition-all hover:border-primario hover:text-primario">
          <Plus className="h-4 w-4" />
          Crear nueva materia
        </button>
      ) : (
        <div className="flex flex-col gap-2.5 rounded-xl border-2 border-primario/30 bg-primario/5 p-4">
          <p className="text-[10px] font-bold text-primario uppercase tracking-wider">Nueva materia</p>
          <input type="text" value={newNombre} onChange={e => setNewNombre(e.target.value)}
            placeholder="Nombre de la materia" className={inputClass} />
          <div className="grid grid-cols-4 gap-2">
            <input type="number" value={newNivel} onChange={e => setNewNivel(parseInt(e.target.value) || '')}
              min={1} max={10} placeholder="Sem." className={inputClass} />
            <input type="text" value={newGrupo} onChange={e => setNewGrupo(e.target.value)}
              placeholder="Grupo" className={inputClass} />
            <input type="number" value={newHoras} onChange={e => setNewHoras(parseInt(e.target.value) || '')}
              min={1} placeholder="Horas" className={inputClass} />
            <input type="number" value={newCreditos} onChange={e => setNewCreditos(parseInt(e.target.value) || '')}
              min={1} placeholder="Créd." className={inputClass} />
          </div>
          <select value={newPrograma} onChange={e => setNewPrograma(e.target.value)}
            className={selectClass}>
            {programas.map(p => (
              <option key={p.codigo} value={p.codigo}>{p.nombre}</option>
            ))}
          </select>
          {asigError && <p className="text-xs text-red-500 font-medium">{asigError}</p>}
          <div className="flex gap-2">
            <button onClick={handleCreateAsig} disabled={creatingAsig || !newNombre.trim()}
              className="flex-1 rounded-lg bg-primario px-3 py-2 text-xs font-bold text-white transition hover:brightness-110 disabled:opacity-50">
              {creatingAsig ? 'Creando...' : 'Agregar materia'}
            </button>
            <button onClick={() => { setShowCrearAsig(false); setAsigError(''); }}
              className="rounded-lg border-2 border-gris10 px-3 py-2 text-xs font-bold text-gris50 transition hover:bg-gris10">
              Cancelar
            </button>
          </div>
        </div>
      )}

      {selectedIds.size > 0 && (
        <p className="text-xs font-semibold text-primario text-center">
          {selectedIds.size} materia{selectedIds.size !== 1 ? 's' : ''} seleccionada{selectedIds.size !== 1 ? 's' : ''}
        </p>
      )}
    </div>
  );

  return (
    <BaseModal
      isOpen={isOpen}
      onClose={step === 2 ? () => setStep(1) : onClose}
      onSave={step === 1 ? goToStep2 : handleSave}
      saving={saving}
      cancelText={step === 2 ? '← Atrás' : 'Cancelar'}
      saveText={step === 1 ? 'Siguiente →' : 'Guardar'}
      title={step === 1 ? 'Registrar nuevo docente' : 'Asignar materias'}
    >
      {stepIndicator}
      {step === 1 ? step1Content : step2Content}
    </BaseModal>
  );
}
