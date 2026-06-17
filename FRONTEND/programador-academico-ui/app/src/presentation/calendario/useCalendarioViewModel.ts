import { useState, useEffect, useCallback } from 'react';
import { Programacion } from '../../core/entities/programacion.entity';
import { Asignatura } from '../../core/entities/asignatura.entity';
import { Docente } from '../../core/entities/profesor.entity';
import { GrupoSemestre } from '../../core/entities/grupo_semestre.entity';
import { ProgramacionRepository } from '../../infrastructure/repositories/programacion.repository';
import { AsignaturaRepository } from '../../infrastructure/repositories/asignatura.repository';
import { ProfesorRepository } from '../../infrastructure/repositories/profesor.repository';
import { GrupoSemestreRepository } from '../../infrastructure/repositories/grupo_semestre.repository';
import { mapAsignatura } from '../../infrastructure/mappers/asignatura.mapper';

export function useCalendarioViewModel() {
  const [programaciones, setProgramaciones] = useState<Programacion[]>([]);
  const [asignaturas, setAsignaturas] = useState<Asignatura[]>([]);
  const [docentes, setDocentes] = useState<Docente[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [selectedPrograma, setSelectedPrograma] = useState<string>('sistemas');
  const [selectedNivel, setSelectedNivel] = useState<number>(1);
  const [grupos, setGrupos] = useState<GrupoSemestre[]>([]);
  const [selectedGrupo, setSelectedGrupo] = useState<GrupoSemestre | null>(null);

  const fetchAsignaturas = useCallback(async () => {
    try {
      const [asigs, docs] = await Promise.all([
        AsignaturaRepository.getAsignaturas(selectedGrupo?.letra),
        new ProfesorRepository().getProfesores(),
      ]);
      setAsignaturas((Array.isArray(asigs) ? asigs : []).map(mapAsignatura));
      setDocentes(Array.isArray(docs) ? docs : []);
    } catch (err: any) {
      setError(err.message || 'Error cargando datos');
    }
  }, [selectedGrupo?.letra]);

  const fetchGrupos = useCallback(async (programa: string, nivel: number) => {
    try {
      const gs = await GrupoSemestreRepository.getByProgramaNivel(programa, nivel);
      setGrupos(gs);
      setSelectedGrupo(prev => {
        const stillExists = prev && gs.find(g => g.id === prev.id);
        return stillExists ? prev : (gs[0] ?? null);
      });
      return gs;
    } catch (err: any) {
      setError(err.message || 'Error cargando grupos');
      return [];
    }
  }, []);

  useEffect(() => {
    fetchGrupos(selectedPrograma, selectedNivel);
  }, [selectedPrograma, selectedNivel, fetchGrupos]);

  useEffect(() => {
    fetchAsignaturas();
  }, [fetchAsignaturas]);

  const fetchProgramaciones = useCallback(async () => {
    if (!selectedGrupo) {
      setProgramaciones([]);
      setLoading(false);
      return;
    }
    try {
      // Sin setLoading(true): refetch tras mover/añadir/eliminar NO debe vaciar la grilla
      // (causaba el parpadeo "no content"). El loading inicial ya arranca en true.
      setError(null);
      const data = await ProgramacionRepository.getByPrograma(
        selectedPrograma, selectedNivel, selectedGrupo.letra
      );
      setProgramaciones(data);
    } catch (err: any) {
      setError(err.message || 'Error cargando programaciones');
    } finally {
      setLoading(false);
    }
  }, [selectedPrograma, selectedNivel, selectedGrupo]);

  useEffect(() => {
    fetchProgramaciones();
  }, [fetchProgramaciones]);

  const deleteProgramacion = async (id: number) => {
    await ProgramacionRepository.delete(id);
    await Promise.all([fetchProgramaciones(), fetchAsignaturas()]);
  };

  const deleteBloque = async (ids: number[]) => {
    await ProgramacionRepository.deleteMany(ids);
    await Promise.all([fetchProgramaciones(), fetchAsignaturas()]);
  };

  const editarBloque = async (
    ids: number[], params: { dia_semana: string; hora_inicio: string; hora_fin: string; docente_id?: number; salon_id?: number },
  ) => {
    await ProgramacionRepository.editarBloque(ids, params.dia_semana, params.hora_inicio, params.hora_fin, params.docente_id, params.salon_id);
    await Promise.all([fetchProgramaciones(), fetchAsignaturas()]);
  };

  const createProgramacion = async (params: {
    asignatura_id: number;
    docente_id?: number;
    dia_semana?: string;
    hora_inicio?: string;
    hora_fin?: string;
    salon_id?: number;
  }) => {
    await ProgramacionRepository.create({ ...params, grupo_letra: selectedGrupo?.letra });
    await Promise.all([fetchProgramaciones(), fetchAsignaturas()]);
  };

  const updateProgramacion = async (id: number, params: Record<string, any>) => {
    await ProgramacionRepository.update(id, params);
    await Promise.all([fetchProgramaciones(), fetchAsignaturas()]);
  };

  const moverBloque = async (movimientos: { id: number; dia_semana: string; hora_inicio: string; hora_fin: string }[]) => {
    await ProgramacionRepository.moverBloque(movimientos);
    await Promise.all([fetchProgramaciones(), fetchAsignaturas()]);
  };

  const generarCalendario = async (restriccion?: string): Promise<{ creadas: number; errores: string[]; mensaje: string }> => {
    if (!selectedGrupo) throw new Error('No hay grupo seleccionado');
    const result = await ProgramacionRepository.generarCalendario(
      selectedPrograma, selectedNivel, selectedGrupo.letra, restriccion
    );
    await Promise.all([fetchProgramaciones(), fetchAsignaturas()]);
    return result;
  };

  const generarTodo = async (restriccion?: string): Promise<{ total_creadas: number; total_errores: string[]; programas_generados: { programa: string; nivel: number; creadas: number }[]; mensaje: string }> => {
    const result = await ProgramacionRepository.generarTodo(restriccion);
    await Promise.all([fetchProgramaciones(), fetchAsignaturas()]);
    return result;
  };

  const clearAll = async (): Promise<{ mensaje: string }> => {
    const result = await ProgramacionRepository.clearAll();
    await Promise.all([fetchProgramaciones(), fetchAsignaturas()]);
    return result;
  };

  const clearSemestre = async (): Promise<{ mensaje: string }> => {
    if (!selectedGrupo) throw new Error('No hay grupo seleccionado');
    const result = await ProgramacionRepository.clearSemestre(selectedPrograma, selectedNivel, selectedGrupo.letra);
    await Promise.all([fetchProgramaciones(), fetchAsignaturas()]);
    return result;
  };

  const niveles = Array.from({ length: 10 }, (_, i) => i + 1);

  return {
    programaciones,
    asignaturas,
    docentes,
    loading,
    error,
    selectedPrograma, setSelectedPrograma,
    selectedNivel, setSelectedNivel,
    grupos,
    selectedGrupo, setSelectedGrupo,
    niveles,
    totalProgramadas: programaciones.length,
    deleteProgramacion,
    deleteBloque,
    editarBloque,
    createProgramacion,
    updateProgramacion,
    moverBloque,
    generarCalendario,
    generarTodo,
    clearAll,
    clearSemestre,
    refreshProgramaciones: fetchProgramaciones,
  };
}
