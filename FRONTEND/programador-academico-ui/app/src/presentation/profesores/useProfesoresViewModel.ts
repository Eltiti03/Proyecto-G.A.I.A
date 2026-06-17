import { useState, useEffect, useMemo, useRef } from 'react';
import { Docente } from '../../core/entities/profesor.entity';
import { Programacion } from '../../core/entities/programacion.entity';
import { ProfesorRepository } from '../../infrastructure/repositories/profesor.repository';
import { GetProfesoresUseCase } from '../../application/profesores/get-profesores.usecase';
import { GetHorarioUseCase } from '../../application/profesores/get-horario.usecase';

export const useProfesoresViewModel = () => {
  const [docentes, setDocentes] = useState<Docente[]>([]);
  const [search, setSearch] = useState('');
  const [selectedDocente, setSelectedDocente] = useState<Docente | null>(null);
  const [horario, setHorario] = useState<Programacion[]>([]);
  const [loading, setLoading] = useState(true);

  const repository = useMemo(() => new ProfesorRepository(), []);
  const getProfesoresUseCase = useMemo(() => new GetProfesoresUseCase(repository), [repository]);
  const getHorarioUseCase = useMemo(() => new GetHorarioUseCase(repository), [repository]);

  useEffect(() => {
    let alive = true;
    const fetchDocentes = async () => {
      try {
        const list = await getProfesoresUseCase.execute();
        if (alive) {
          setDocentes(list);
          if (list.length > 0) setSelectedDocente(list[0]);
        }
      } catch (err) {
        console.error('Error fetching docentes', err);
      } finally {
        if (alive) setLoading(false);
      }
    };
    fetchDocentes();
    return () => { alive = false; };
  }, [getProfesoresUseCase]);

  const fetchHorario = async (docenteId: number) => {
    try {
      const data = await getHorarioUseCase.execute(docenteId);
      setHorario(data);
    } catch (err) {
      console.error('Error fetching horario', err);
      setHorario([]);
    }
  };

  // Ref keeps refreshHorario pointing at the CURRENT docente even when the
  // user switches selection while an async request is still in flight.
  const selectedDocenteRef = useRef(selectedDocente);
  selectedDocenteRef.current = selectedDocente;

  useEffect(() => {
    if (!selectedDocente) {
      setHorario([]);
      return;
    }
    fetchHorario(selectedDocente.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedDocente]);

  const refreshHorario = async () => {
    const actual = selectedDocenteRef.current;
    if (actual) await fetchHorario(actual.id);
  };

  const filteredDocentes = docentes.filter(d =>
    d.nombre.toLowerCase().includes(search.toLowerCase()) ||
    d.correo.toLowerCase().includes(search.toLowerCase())
  );

  const asignaturasChips = useMemo(() => {
    const map = new Map();
    horario.forEach(h => {
      if (!map.has(h.asignatura.id)) {
        map.set(h.asignatura.id, h.asignatura.nombre);
      }
    });
    return Array.from(map.values());
  }, [horario]);

  const isSlotOccupied = (dia: string, horaStr: string) => {
    return horario.some(h => h.dia_semana === dia && h.hora_inicio === horaStr);
  };

  // Refresh silencioso: NO togglea loading para no vaciar la vista al mover/añadir/eliminar
  // (eso causaba el parpadeo). El loading inicial vive en el useEffect de montaje.
  const refreshDocentes = async () => {
    try {
      const list = await getProfesoresUseCase.execute();
      setDocentes(list);
    } catch (err) {
      console.error('Error fetching docentes', err);
    }
  };

  const createDocente = async (data: {
    nombre: string;
    correo: string;
    limite_horas?: number | null;
    observacion?: string;
  }): Promise<Docente> => {
    const created = await repository.create(data);
    await refreshDocentes();
    return created;
  };

  const updateDocente = async (id: number, data: Partial<Docente>) => {
    await repository.update(id, data);
    await refreshDocentes();
  };

  const deleteDocente = async (id: number) => {
    await repository.delete(id);
    setSelectedDocente(prev => prev?.id === id ? null : prev);
    await refreshDocentes();
  };

  return {
    docentes: filteredDocentes,
    search,
    setSearch,
    selectedDocente,
    setSelectedDocente,
    horario,
    loading,
    asignaturasChips,
    isSlotOccupied,
    refreshDocentes,
    refreshHorario,
    createDocente,
    updateDocente,
    deleteDocente,
  };
};
