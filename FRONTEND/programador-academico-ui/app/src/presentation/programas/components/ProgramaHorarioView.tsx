import React, { useEffect, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { Programa } from '../../../core/entities/programa.entity';
import { CalendarGrid } from '../../calendario/components/CalendarGrid';
import { ProgramacionRepository } from '../../../infrastructure/repositories/programacion.repository';
import { GrupoSemestreRepository } from '../../../infrastructure/repositories/grupo_semestre.repository';
import { Programacion } from '../../../core/entities/programacion.entity';
import { GrupoSemestre } from '../../../core/entities/grupo_semestre.entity';
import { useProgramas } from '../../../shared/hooks/useProgramas';

export function ProgramaHorarioView({ programa }: { programa: Programa }) {
  const { color } = useProgramas();
  const [nivel, setNivel] = useState(1);
  const [grupos, setGrupos] = useState<GrupoSemestre[]>([]);
  const [grupo, setGrupo] = useState<GrupoSemestre | null>(null);
  const [progs, setProgs] = useState<Programacion[]>([]);

  useEffect(() => {
    GrupoSemestreRepository.getByProgramaNivel(programa.codigo, nivel).then(gs => {
      setGrupos(gs); setGrupo(gs[0] ?? null);
    });
  }, [programa.codigo, nivel]);

  useEffect(() => {
    if (!grupo) { setProgs([]); return; }
    ProgramacionRepository.getByPrograma(programa.codigo, nivel, grupo.letra).then(setProgs);
  }, [programa.codigo, nivel, grupo]);

  const niveles = Array.from({ length: 10 }, (_, i) => i + 1);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-4 rounded-2xl border border-gris10 bg-white p-3">
        <div className="flex items-center gap-2">
          <span className="text-xs font-medium text-gris50">Semestre:</span>
          <div className="relative">
            <select value={nivel} onChange={e => setNivel(Number(e.target.value))}
              className="appearance-none rounded-lg border border-gris30 bg-gris10 px-4 py-1.5 pr-8 text-xs font-medium text-secundario outline-none focus:border-primario">
              {niveles.map(n => <option key={n} value={n}>Semestre {n}</option>)}
            </select>
            <ChevronDown className="pointer-events-none absolute right-2 top-1/2 h-4 w-4 -translate-y-1/2 text-secundario" />
          </div>
        </div>
        {grupos.length > 0 && (
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-xs font-semibold text-gris50">Grupo:</span>
            {grupos.map(g => (
              <button key={g.id} onClick={() => setGrupo(g)}
                className={`rounded-lg px-3 py-1.5 text-xs font-bold transition-colors border ${grupo?.id === g.id ? 'bg-primario text-white border-primario' : 'bg-white text-secundario border-gris10 hover:border-primario'}`}>
                {nivel}{g.letra}
              </button>
            ))}
          </div>
        )}
      </div>
      <div className="rounded-2xl border border-gris10 bg-white p-4">
        <CalendarGrid programaciones={progs} onSlotSelect={() => {}} onCardClick={() => {}} readOnly programaColor={color} />
      </div>
    </div>
  );
}
