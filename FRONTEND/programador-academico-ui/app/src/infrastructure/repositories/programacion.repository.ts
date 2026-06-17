import api from '../api/api';
import { Programacion } from '../../core/entities/programacion.entity';

export const ProgramacionRepository = {
  getAll: async (): Promise<Programacion[]> => {
    const { data } = await api.get('/programacion/');
    return Array.isArray(data) ? data : [];
  },

  getByPrograma: async (programa: string, nivel: number, grupoLetra: string): Promise<Programacion[]> => {
    const { data } = await api.get('/consultas/horario-programa', {
      params: { programa, nivel, grupo_letra: grupoLetra },
    });
    return Array.isArray(data) ? data : [];
  },

  generarCalendario: async (programa: string, nivel: number, grupoLetra: string, restriccion?: string): Promise<{ creadas: number; errores: string[]; mensaje: string }> => {
    const params: Record<string, any> = { programa, nivel, grupo_letra: grupoLetra };
    if (restriccion) params.restriccion = restriccion;
    const { data } = await api.post('/ia/generar-calendario', null, { params });
    return data;
  },

  generarTodo: async (restriccion?: string): Promise<{ total_creadas: number; total_errores: string[]; programas_generados: { programa: string; nivel: number; creadas: number }[]; mensaje: string }> => {
    const params: Record<string, any> = {};
    if (restriccion) params.restriccion = restriccion;
    const { data } = await api.post('/ia/generar-todo', null, { params });
    return data;
  },

  generarDocente: async (docenteId: number, restriccion?: string): Promise<{ creadas: number; errores: string[]; mensaje: string }> => {
    const params: Record<string, any> = {};
    if (restriccion) params.restriccion = restriccion;
    const { data } = await api.post(`/ia/generar-docente/${docenteId}`, null, { params });
    return data;
  },

  generarDocentesTodos: async (restriccion?: string): Promise<{ total_creadas: number; total_errores: string[]; docentes_generados: { docente: string; creadas: number }[]; mensaje: string }> => {
    const params: Record<string, any> = {};
    if (restriccion) params.restriccion = restriccion;
    const { data } = await api.post('/ia/generar-docentes', null, { params });
    return data;
  },

  create: async (params: {
    asignatura_id: number;
    docente_id?: number;
    dia_semana?: string;
    hora_inicio?: string;
    hora_fin?: string;
    grupo_letra?: string;
    salon_id?: number;
  }): Promise<Programacion> => {
    const { data } = await api.post('/programacion/', null, { params });
    return data;
  },

  moverBloque: async (
    movimientos: { id: number; dia_semana: string; hora_inicio: string; hora_fin: string }[],
  ): Promise<{ mensaje: string }> => {
    const { data } = await api.post('/programacion/mover', { movimientos });
    return data;
  },

  editarBloque: async (
    ids: number[], dia_semana: string, hora_inicio: string, hora_fin: string, docente_id?: number, salon_id?: number,
  ): Promise<{ mensaje: string }> => {
    const { data } = await api.post('/programacion/editar-bloque', {
      ids, dia_semana, hora_inicio, hora_fin, docente_id: docente_id ?? null, salon_id: salon_id ?? null,
    });
    return data;
  },

  deleteMany: async (ids: number[]): Promise<void> => {
    await Promise.all(ids.map(id => api.delete(`/programacion/${id}`)));
  },

  clearAll: async (): Promise<{ mensaje: string }> => {
    const { data } = await api.delete('/programacion/limpiar-todo');
    return data;
  },

  exportExcel: async (programa: string, nivel: number, grupoLetra: string): Promise<Blob> => {
    const { data } = await api.get('/consultas/horario-programa-excel', {
      params: { programa, nivel, grupo_letra: grupoLetra },
      responseType: 'blob',
    });
    return data;
  },

  clearSemestre: async (programa: string, nivel: number, grupoLetra: string): Promise<{ mensaje: string }> => {
    const { data } = await api.delete('/programacion/limpiar-semestre', {
      params: { programa, nivel, grupo_letra: grupoLetra },
    });
    return data;
  },

  update: async (id: number, params: Record<string, any>): Promise<any> => {
    const { data } = await api.patch(`/programacion/${id}`, null, { params });
    return data;
  },

  delete: async (id: number): Promise<any> => {
    const { data } = await api.delete(`/programacion/${id}`);
    return data;
  },
};
