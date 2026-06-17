import { useState, useEffect, useCallback } from 'react';
import { Asignatura } from '../../core/entities/asignatura.entity';
import { Docente } from '../../core/entities/profesor.entity';
import { AsignaturaRepository } from '../../infrastructure/repositories/asignatura.repository';
import { ProfesorRepository } from '../../infrastructure/repositories/profesor.repository';
import { mapAsignatura } from '../../infrastructure/mappers/asignatura.mapper';

export function useAsignaturasViewModel() {
  const [asignaturas, setAsignaturas] = useState<Asignatura[]>([]);
  const [docentes, setDocentes] = useState<Docente[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const fetchAsignaturas = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const [data, docs] = await Promise.all([
        AsignaturaRepository.getAsignaturas(),
        new ProfesorRepository().getProfesores(),
      ]);
      const list = Array.isArray(data) ? data : [];
      setAsignaturas(list.map(mapAsignatura));
      setDocentes(Array.isArray(docs) ? docs : []);
    } catch (err: any) {
      setError(err.message || 'Error al cargar asignaturas');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAsignaturas();
  }, [fetchAsignaturas]);

  const createAsignatura = async (data: Omit<Asignatura, 'id' | 'esta_activo'>) => {
    await AsignaturaRepository.create(data);
    await fetchAsignaturas();
  };

  const updateAsignatura = async (id: number, data: Partial<Asignatura>) => {
    await AsignaturaRepository.update(id, data);
    await fetchAsignaturas();
  };

  const deleteAsignatura = async (id: number) => {
    await AsignaturaRepository.delete(id);
    await fetchAsignaturas();
  };

  return {
    asignaturas,
    docentes,
    loading,
    error,
    refreshAsignaturas: fetchAsignaturas,
    createAsignatura,
    updateAsignatura,
    deleteAsignatura,
  };
}
