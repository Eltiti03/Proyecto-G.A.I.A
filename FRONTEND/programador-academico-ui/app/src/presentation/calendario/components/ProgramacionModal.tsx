import React, { useState, useEffect } from 'react';
import { BaseModal } from '../../../shared/components/BaseModal';
import { SearchSelect, SearchSelectOption } from '../../../shared/components/SearchSelect';
import { DiaSemana, HoraValida, Programacion, DIAS_SEMANA, HORAS_VALIDAS } from '../../../core/entities/programacion.entity';
import { Asignatura } from '../../../core/entities/asignatura.entity';
import { Docente } from '../../../core/entities/profesor.entity';
import { Salon, TIPO_SALON_LABEL, TipoSalon } from '../../../core/entities/salon.entity';

interface ProgramacionModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (data: {
    dia: DiaSemana;
    hora_inicio: HoraValida;
    hora_fin: HoraValida;
    asignatura_id: number;
    docente_id?: number;
    salon_id?: number;
  }) => void;
  asignaturas: Asignatura[];
  docentes: Docente[];
  salones?: Salon[];
  selectedPrograma: string;
  selectedNivel: number;
  selectedGrupoLetra?: string | null;
  prefilledDia?: DiaSemana | null;
  prefilledHoraInicio?: HoraValida | null;
  prefilledHoraFin?: HoraValida | null;
  programacionInicial?: Programacion | null;
  externalError?: string | null;
  lockedDocente?: Docente | null;          // docente fijo (calendario del docente)
  asignaturasFiltradas?: Asignatura[];     // si llega, reemplaza el filtro interno
}

export function ProgramacionModal({
  isOpen, onClose, onSave,
  asignaturas, docentes, salones, selectedPrograma, selectedNivel, selectedGrupoLetra,
  prefilledDia, prefilledHoraInicio, prefilledHoraFin,
  programacionInicial, externalError, lockedDocente, asignaturasFiltradas,
}: ProgramacionModalProps) {
  const [dia, setDia] = useState<DiaSemana>('Lunes');
  const [horaInicio, setHoraInicio] = useState<HoraValida>('07:00:00');
  const [horaFin, setHoraFin] = useState<HoraValida>('08:00:00');
  const [asignaturaId, setAsignaturaId] = useState<number>(0);
  const [docenteId, setDocenteId] = useState<number>(0);
  const [salonId, setSalonId] = useState<number>(0);
  const [errors, setErrors] = useState<string[]>([]);

  const salonOptions: SearchSelectOption[] = (salones ?? []).map(s => ({
    id: s.id,
    label: s.nombre,
    sublabel: TIPO_SALON_LABEL[s.tipo as TipoSalon] ?? s.tipo,
  }));

  const filteredAsignaturas = asignaturasFiltradas ?? asignaturas.filter(a => {
    const ps = a.programas?.length ? a.programas : [a.programa];
    const esMix = ps.length > 1;
    return a.nivel === selectedNivel &&
      (esMix || selectedGrupoLetra == null || a.grupo === selectedGrupoLetra) &&
      ps.includes(selectedPrograma);
  });

  const faltanBadge = (a: Asignatura) => {
    const faltan = Math.max(0, a.horas - (a.horas_programadas ?? 0));
    const completa = faltan === 0;
    return (
      <span className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold ${completa ? 'bg-aceptado/15 text-aceptado' : 'bg-primario/10 text-primario'}`}>
        {completa ? 'completa' : `faltan ${faltan}h`}
      </span>
    );
  };

  // Asignaturas del docente elegido (en este contexto). Con docente fijo, ya vienen filtradas.
  const asignaturasParaDocente = lockedDocente
    ? filteredAsignaturas
    : filteredAsignaturas.filter(a => a.docente_id === docenteId || a.id === asignaturaId);
  const asignaturaOptions: SearchSelectOption[] = asignaturasParaDocente.map(a => ({
    id: a.id!, label: a.nombre, sublabel: `Semestre ${a.nivel} — Grupo ${a.grupo}`, trailing: faltanBadge(a),
  }));

  // Docentes de ESTE semestre/grupo: los que dictan alguna asignatura del contexto.
  const docentesDelSemestre = new Set(
    filteredAsignaturas.map(a => a.docente_id).filter((x): x is number => x != null),
  );
  const docenteOptions: SearchSelectOption[] = docentes
    .filter(d => docentesDelSemestre.has(d.id))
    .map(d => ({ id: d.id, label: d.nombre, sublabel: d.correo }));

  const asignaturaBloqueada = !lockedDocente && !docenteId;

  const fromGrid = !!(prefilledDia && prefilledHoraInicio && prefilledHoraFin) && !programacionInicial;
  const isEditing = !!programacionInicial;

  useEffect(() => {
    if (isOpen) {
      setErrors([]);
      if (programacionInicial) {
        setDia((programacionInicial.dia_semana as DiaSemana) || 'Lunes');
        setHoraInicio((programacionInicial.hora_inicio as HoraValida) || '07:00:00');
        setHoraFin((programacionInicial.hora_fin as HoraValida) || '08:00:00');
        setAsignaturaId(programacionInicial.asignatura.id);
        setDocenteId(programacionInicial.docente?.id ?? lockedDocente?.id ?? 0);
        setSalonId(programacionInicial.salon?.id ?? 0);
      } else {
        setDia(prefilledDia || 'Lunes');
        setHoraInicio(prefilledHoraInicio || '07:00:00');
        setHoraFin(prefilledHoraFin || '08:00:00');
        setAsignaturaId(0);
        setDocenteId(lockedDocente?.id ?? 0);
        setSalonId(0);
      }
    }
  }, [isOpen, prefilledDia, prefilledHoraInicio, prefilledHoraFin, programacionInicial, lockedDocente]);

  const validate = (): boolean => {
    const errs: string[] = [];
    if (!docenteId) errs.push('Selecciona un docente');
    if (!asignaturaId) errs.push('Selecciona una asignatura');
    const startIdx = HORAS_VALIDAS.indexOf(horaInicio);
    const endIdx = HORAS_VALIDAS.indexOf(horaFin);
    if (endIdx <= startIdx) errs.push('Hora fin debe ser posterior a hora inicio');
    setErrors(errs);
    return errs.length === 0;
  };

  // Bloquea elegir una materia que ya tiene todas sus horas. Mensaje claro en vez de
  // dejar seleccionar y fallar al guardar.
  const pickAsignatura = (id: number) => {
    const a = asignaturasParaDocente.find(x => x.id === id);
    if (a && Math.max(0, a.horas - (a.horas_programadas ?? 0)) === 0) {
      setErrors([`"${a.nombre}" ya tiene sus ${a.horas}h completas. Para añadir más, súbelas en Asignaturas.`]);
      return;
    }
    setErrors([]);
    setAsignaturaId(id);
  };

  const handleSave = () => {
    if (!validate()) return;
    onSave({
      dia,
      hora_inicio: horaInicio,
      hora_fin: horaFin,
      asignatura_id: asignaturaId,
      docente_id: docenteId || undefined,
      salon_id: salonId || undefined,
    });
  };

  const fmtHour = (h: string) => {
    const [hh, mm] = h.split(':');
    return `${parseInt(hh)}:${mm.substring(0, 2)}`;
  };

  const selectClass = "w-full h-[40px] rounded-lg border-2 border-[#D9D9D9] bg-white px-3 py-2 pr-3 text-xs font-semibold text-secundario outline-none focus:border-primario appearance-none cursor-pointer";
  const labelClass = "text-sm font-medium text-secundario";

  return (
    <BaseModal
      isOpen={isOpen}
      onClose={onClose}
      noBlur
      onSave={handleSave}
      title={isEditing ? 'Editar programación' : 'Programar clase'}
      saveText={isEditing ? 'Guardar cambios' : 'Programar'}
    >
      {(errors.length > 0 || externalError) && (
        <div className="rounded-lg bg-negado/10 border border-negado p-3 flex flex-col gap-1">
          {errors.map((e, i) => (
            <span key={i} className="text-xs font-semibold text-negado">{e}</span>
          ))}
          {externalError && (
            <span className="text-xs font-semibold text-negado">{externalError}</span>
          )}
        </div>
      )}

      <div className="flex flex-col gap-1.5">
        <label className={labelClass}>Docente</label>
        {lockedDocente ? (
          <div className="flex h-[40px] w-full items-center rounded-lg border-2 border-gris10 bg-gris10/40 px-3 text-xs font-semibold text-gris50">
            {lockedDocente.nombre}
          </div>
        ) : (
          <SearchSelect
            value={docenteId}
            onChange={(v) => { setDocenteId(v); setAsignaturaId(0); }}
            options={docenteOptions}
            placeholder="Seleccionar docente..."
            title="Buscar docente"
          />
        )}
      </div>

      <div className="flex flex-col gap-1.5">
        <label className={labelClass}>Asignatura{lockedDocente ? '' : ` (Semestre ${selectedNivel})`}</label>
        <SearchSelect
          value={asignaturaId}
          onChange={pickAsignatura}
          options={asignaturaOptions}
          placeholder={asignaturaBloqueada ? 'Elige un docente primero' : 'Seleccionar asignatura...'}
          disabled={asignaturaBloqueada}
          title="Buscar asignatura"
        />
      </div>

      {salones && salones.length > 0 && (
        <div className="flex flex-col gap-1.5">
          <label className={labelClass}>Salón (opcional)</label>
          <SearchSelect
            value={salonId}
            onChange={setSalonId}
            options={salonOptions}
            placeholder="Sin salón asignado"
            emptyOptionLabel="Sin salón"
            title="Buscar salón"
          />
        </div>
      )}

      <div className="flex gap-4">
        <div className="flex flex-1 flex-col gap-1.5">
          <label className={labelClass}>Día</label>
          <select value={dia} onChange={(e) => setDia(e.target.value as DiaSemana)} disabled={fromGrid} className={`${selectClass} ${fromGrid ? 'bg-gris10/40 text-gris50' : ''}`}>
            {DIAS_SEMANA.map(d => <option key={d} value={d}>{d}</option>)}
          </select>
        </div>
      </div>

      <div className="flex gap-4">
        <div className="flex flex-1 flex-col gap-1.5">
          <label className={labelClass}>Hora inicio</label>
          <select value={horaInicio} onChange={(e) => setHoraInicio(e.target.value as HoraValida)} disabled={fromGrid} className={`${selectClass} ${fromGrid ? 'bg-gris10/40 text-gris50' : ''}`}>
            {HORAS_VALIDAS.map(h => <option key={h} value={h}>{fmtHour(h)}</option>)}
          </select>
        </div>
        <div className="flex flex-1 flex-col gap-1.5">
          <label className={labelClass}>Hora fin</label>
          <select value={horaFin} onChange={(e) => setHoraFin(e.target.value as HoraValida)} disabled={fromGrid} className={`${selectClass} ${fromGrid ? 'bg-gris10/40 text-gris50' : ''}`}>
            {HORAS_VALIDAS.map(h => <option key={h} value={h}>{fmtHour(h)}</option>)}
          </select>
        </div>
      </div>
    </BaseModal>
  );
}
