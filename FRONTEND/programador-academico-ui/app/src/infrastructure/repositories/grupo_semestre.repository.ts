import api from '../api/api';
import { GrupoSemestre } from '../../core/entities/grupo_semestre.entity';

export const GrupoSemestreRepository = {
  getByProgramaNivel: async (programa: string, nivel: number): Promise<GrupoSemestre[]> => {
    const { data } = await api.get('/grupos-semestre/', { params: { programa, nivel } });
    return Array.isArray(data) ? data : [];
  },

  updateJornada: async (id: number, jornada: 'diurna' | 'nocturna'): Promise<GrupoSemestre> => {
    const { data } = await api.patch(`/grupos-semestre/${id}/jornada`, null, { params: { jornada } });
    return data;
  },
};
