import React, { useState, useEffect, useRef } from 'react';
import { Search, Check, ChevronDown } from 'lucide-react';
import { Asignatura } from '../../../core/entities/asignatura.entity';
import { Docente } from '../../../core/entities/profesor.entity';
import { BaseModal } from '../../../shared/components/BaseModal';
import { SearchSelect } from '../../../shared/components/SearchSelect';
import { useProgramas } from '../../../shared/hooks/useProgramas';

interface AsignaturaModalProps {
  isOpen: boolean;
  onClose: () => void;
  tipoFormulario: 'Crear' | 'Editar';
  asignaturaInicial?: Asignatura | null;
  docentes?: Docente[];
  asignaturas?: Asignatura[];
  onSave: (asignatura: Partial<Asignatura>) => void;
}

export function AsignaturaModal({ isOpen, onClose, tipoFormulario, asignaturaInicial, docentes = [], asignaturas = [], onSave }: AsignaturaModalProps) {
  const { programas, label } = useProgramas();
  const defaultPrograma = programas[0]?.codigo ?? 'sistemas';
  const [nombre, setNombre] = useState('');
  const [nivel, setNivel] = useState<number | ''>(1);
  const [selectedProgramas, setSelectedProgramas] = useState<string[]>([]);
  const [progPickerOpen, setProgPickerOpen] = useState(false);
  const progPickerRef = useRef<HTMLDivElement>(null);
  const [grupo, setGrupo] = useState('');
  const [creditos, setCreditos] = useState<number | ''>(3);
  const [horas, setHoras] = useState<number | ''>(3);
  const [docenteId, setDocenteId] = useState<number | ''>('');
  const [step, setStep] = useState<1 | 2>(1);
  const [formError, setFormError] = useState('');
  const [docenteSearch, setDocenteSearch] = useState('');

  useEffect(() => {
    if (isOpen) {
      const inic = asignaturaInicial?.programas?.length
        ? asignaturaInicial.programas
        : [defaultPrograma];
      setNombre(asignaturaInicial?.nombre || '');
      setNivel(typeof asignaturaInicial?.nivel === 'number' ? asignaturaInicial.nivel : 1);
      setSelectedProgramas(inic);
      setProgPickerOpen(false);
      setGrupo(asignaturaInicial?.grupo || '');
      setCreditos(asignaturaInicial?.creditos ?? 3);
      setHoras(asignaturaInicial?.horas ?? 3);
      setDocenteId(asignaturaInicial?.docente_id ?? '');
      setStep(1);
      setFormError('');
      setDocenteSearch('');
    }
  }, [isOpen, asignaturaInicial, defaultPrograma]);

  // Cierra el picker al clicar fuera. No usamos un backdrop fijo: dentro de un modal
  // z-50 quedaría detrás y nunca recibiría el clic.
  useEffect(() => {
    if (!progPickerOpen) return;
    const onDown = (e: MouseEvent) => {
      if (progPickerRef.current && !progPickerRef.current.contains(e.target as Node)) {
        setProgPickerOpen(false);
      }
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [progPickerOpen]);

  const esMixta = selectedProgramas.length >= 2;

  const togglePrograma = (codigo: string) => {
    setSelectedProgramas(s => s.includes(codigo) ? s.filter(c => c !== codigo) : [...s, codigo]);
  };

  // Returns error text or '' — same rule for Crear and Editar:
  // no two asignaturas with identical nombre+nivel+grupo + same set of programas.
  const validarDatos = (): string => {
    if (!nombre.trim() || !grupo.trim()) {
      return 'Nombre y grupo son obligatorios.';
    }
    if (selectedProgramas.length === 0) {
      return 'Selecciona al menos un programa.';
    }
    const mismoSet = (a: Asignatura) => {
      const s = a.programas?.length ? a.programas : [a.programa];
      return s.length === selectedProgramas.length && s.every(c => selectedProgramas.includes(c));
    };
    const nivelNum = nivel === '' ? 1 : Number(nivel);
    const duplicada = asignaturas.some(a =>
      a.id !== asignaturaInicial?.id &&
      a.nombre.trim().toLowerCase() === nombre.trim().toLowerCase() &&
      a.nivel === nivelNum &&
      a.grupo.trim().toLowerCase() === grupo.trim().toLowerCase() &&
      mismoSet(a)
    );
    if (duplicada) {
      return 'Ya existe esa materia con el mismo semestre, grupo y programa(s). No pueden existir dos grupos iguales.';
    }
    return '';
  };

  const goToStep2 = () => {
    const err = validarDatos();
    if (err) { setFormError(err); return; }
    setFormError('');
    setStep(2);
  };

  const handleSave = () => {
    if (tipoFormulario === 'Editar') {
      const err = validarDatos();
      if (err) { setFormError(err); return; }
    }
    onSave({
      id: asignaturaInicial?.id,
      nombre,
      nivel: nivel === '' ? 1 : Number(nivel),
      programas: selectedProgramas,
      grupo,
      creditos: creditos === '' ? 0 : Number(creditos),
      horas: horas === '' ? 0 : Number(horas),
      docente_id: docenteId === '' ? null : Number(docenteId),
    });
  };

  const inputClass = "w-full h-[37px] rounded-lg border-2 border-[#D9D9D9] px-4 py-2 text-sm font-bold text-gris50 outline-none focus:border-primario";
  const selectClass = "w-full rounded-lg border-2 border-[#D9D9D9] px-4 py-[9px] text-sm font-bold text-gris50 outline-none focus:border-primario bg-white";

  const errorBanner = formError && (
    <div className="rounded-lg bg-negado/10 border border-negado px-3 py-2 text-xs font-semibold text-negado">
      {formError}
    </div>
  );

  const datosContent = (
    <>
      {errorBanner}
      <div className="flex flex-col gap-2">
        <label className="text-sm font-bold text-secundario">Nombre de la asignatura</label>
        <input type="text" value={nombre} onChange={(e) => setNombre(e.target.value)} placeholder="Ej. Cálculo I" className={inputClass} />
      </div>

      <div className="flex gap-4">
        <div className="flex flex-1 flex-col gap-2">
          <label className="text-sm font-bold text-secundario">Semestre</label>
          <input type="number" value={nivel} onChange={(e) => setNivel(parseInt(e.target.value) || '')} min={1} max={10} placeholder="Ej. 2" className={inputClass} />
        </div>
        <div className="flex flex-1 flex-col gap-2">
          <label className="text-sm font-bold text-secundario">Grupo</label>
          <input type="text" value={grupo} onChange={(e) => setGrupo(e.target.value)} placeholder="Ej. A, B, N" className={inputClass} />
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <label className="text-sm font-bold text-secundario">
          Programa(s) <span className="font-normal text-gris30">(marca 2 o más para mixta)</span>
        </label>
        <div className="relative" ref={progPickerRef}>
          <button
            type="button"
            onClick={() => setProgPickerOpen(o => !o)}
            className={`${selectClass} flex items-center justify-between gap-2 text-left`}
          >
            <span className="truncate">
              {selectedProgramas.length === 0
                ? 'Selecciona programa(s)'
                : esMixta
                  ? `Mixta · ${selectedProgramas.map(label).join(', ')}`
                  : label(selectedProgramas[0])}
            </span>
            <ChevronDown className="h-4 w-4 flex-shrink-0 text-gris30" />
          </button>
          {progPickerOpen && (
            <>
              <div className="absolute z-50 mt-1 w-full max-h-56 overflow-auto rounded-lg border-2 border-gris10 bg-white shadow-lg">
                {programas.map(p => {
                  const on = selectedProgramas.includes(p.codigo);
                  return (
                    <button
                      key={p.codigo}
                      type="button"
                      onClick={() => togglePrograma(p.codigo)}
                      className="flex w-full items-center gap-3 px-4 py-2.5 text-left text-sm font-semibold text-secundario hover:bg-gris10/40"
                    >
                      <span className={`flex h-5 w-5 flex-shrink-0 items-center justify-center rounded border-2 transition-colors ${on ? 'border-primario bg-primario' : 'border-gris30'}`}>
                        {on && <Check className="h-3 w-3 text-white" strokeWidth={3} />}
                      </span>
                      <span className="h-3 w-3 flex-shrink-0 rounded-full" style={{ backgroundColor: p.color }} />
                      {p.nombre}
                    </button>
                  );
                })}
              </div>
            </>
          )}
        </div>
        {esMixta && (
          <p className="text-xs text-gris30">
            Una sola clase compartida en {selectedProgramas.length} programas (mismo semestre y grupo).
          </p>
        )}
      </div>

      {tipoFormulario === 'Editar' && docentes.length > 0 && (
        <div className="flex flex-col gap-2">
          <label className="text-sm font-bold text-secundario">Docente asignado <span className="font-normal text-gris30">(opcional)</span></label>
          <SearchSelect
            value={typeof docenteId === 'number' ? docenteId : 0}
            onChange={(id) => setDocenteId(id === 0 ? '' : id)}
            options={docentes.map(d => ({ id: d.id, label: d.nombre, sublabel: d.correo }))}
            placeholder="Sin asignar"
            emptyOptionLabel="Sin asignar"
            title="Buscar docente"
          />
        </div>
      )}

      <div className="flex gap-4">
        <div className="flex flex-1 flex-col gap-2">
          <label className="text-sm font-bold text-secundario">Créditos</label>
          <input type="number" value={creditos} onChange={(e) => setCreditos(parseInt(e.target.value) || '')} min={1} placeholder="Ej. 3" className={inputClass} />
        </div>
        <div className="flex flex-1 flex-col gap-2">
          <label className="text-sm font-bold text-secundario">Horas / semana</label>
          <input type="number" value={horas} onChange={(e) => setHoras(parseInt(e.target.value) || '')} min={1} placeholder="Ej. 3" className={inputClass} />
        </div>
      </div>

    </>
  );

  if (tipoFormulario === 'Editar') {
    return (
      <BaseModal
        isOpen={isOpen}
        onClose={onClose}
        onSave={handleSave}
        title="Editar asignatura"
      >
        {datosContent}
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
        {step === 1 ? 'Datos de la asignatura' : 'Asignar docente'}
      </span>
    </div>
  );

  const filteredDocentes = docentes.filter(d =>
    d.nombre.toLowerCase().includes(docenteSearch.toLowerCase())
  );

  const docenteContent = (
    <div className="flex flex-col gap-3">
      <p className="text-xs font-medium text-gris50">
        Cada asignatura tiene un único docente. Puedes dejarla sin asignar y hacerlo después.
      </p>
      <div className="relative">
        <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-gris30" />
        <input type="text" placeholder="Buscar docente..." value={docenteSearch}
          onChange={e => setDocenteSearch(e.target.value)}
          className="w-full h-[37px] rounded-lg border-2 border-[#D9D9D9] pl-9 pr-4 py-2 text-sm font-bold text-gris50 outline-none focus:border-primario" />
      </div>

      <div className="flex flex-col gap-1.5 max-h-[220px] overflow-y-auto pr-1">
        <button onClick={() => setDocenteId('')}
          className={`flex items-center gap-3 rounded-xl border-2 px-4 py-3 text-left transition-all ${
            docenteId === '' ? 'border-primario bg-primario/5' : 'border-gris10 bg-white hover:border-gris30 hover:bg-gris10/30'
          }`}>
          <div className={`flex h-5 w-5 flex-shrink-0 items-center justify-center rounded-full border-2 transition-colors ${
            docenteId === '' ? 'border-primario bg-primario' : 'border-gris30'
          }`}>
            {docenteId === '' && <Check className="h-3 w-3 text-white" strokeWidth={3} />}
          </div>
          <p className="text-sm font-bold text-secundario">Sin asignar</p>
        </button>

        {filteredDocentes.length === 0 ? (
          <p className="py-4 text-center text-sm text-gris50 font-medium">
            {docentes.length === 0 ? 'No hay docentes registrados.' : 'No se encontraron docentes.'}
          </p>
        ) : (
          filteredDocentes.map(d => {
            const sel = docenteId === d.id;
            return (
              <button key={d.id} onClick={() => setDocenteId(sel ? '' : d.id)}
                className={`flex items-center gap-3 rounded-xl border-2 px-4 py-3 text-left transition-all ${
                  sel ? 'border-primario bg-primario/5' : 'border-gris10 bg-white hover:border-gris30 hover:bg-gris10/30'
                }`}>
                <div className={`flex h-5 w-5 flex-shrink-0 items-center justify-center rounded-full border-2 transition-colors ${
                  sel ? 'border-primario bg-primario' : 'border-gris30'
                }`}>
                  {sel && <Check className="h-3 w-3 text-white" strokeWidth={3} />}
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-bold text-secundario truncate">{d.nombre}</p>
                  <p className="text-xs text-gris30 font-medium truncate">{d.correo}</p>
                </div>
              </button>
            );
          })
        )}
      </div>
    </div>
  );

  return (
    <BaseModal
      isOpen={isOpen}
      onClose={step === 2 ? () => setStep(1) : onClose}
      onSave={step === 1 ? goToStep2 : handleSave}
      cancelText={step === 2 ? '← Atrás' : 'Cancelar'}
      saveText={step === 1 ? 'Siguiente →' : 'Guardar'}
      title={step === 1 ? 'Registrar nueva asignatura' : 'Asignar docente'}
    >
      {stepIndicator}
      {step === 1 ? datosContent : docenteContent}
    </BaseModal>
  );
}
