import api from '../api/api';
import { Asignatura } from '../../core/entities/asignatura.entity';

export const AsignaturaRepository = {
  getAsignaturas: async (paraGrupoLetra?: string) => {
    const params: Record<string, any> = {};
    if (paraGrupoLetra !== undefined) params.para_grupo_letra = paraGrupoLetra;
    const response = await api.get('/asignaturas/', { params });
    return response.data;
  },

  create: async (data: Omit<Asignatura, 'id' | 'esta_activo'>): Promise<Asignatura> => {
    // Los escalares van como query params; `programas` va como cuerpo (array JSON crudo),
    // porque el backend lo declara como Body(...). Se separa para no duplicarlo en el query.
    const { programas, programa, ...rest } = data as any;
    const response = await api.post('/asignaturas/', programas ?? null, { params: rest });
    return response.data;
  },

  update: async (id: number, data: Partial<Asignatura>): Promise<Asignatura> => {
    const { programas, programa, ...rest } = data as any;
    const response = await api.patch(`/asignaturas/${id}`, programas ?? null, { params: rest });
    return response.data;
  },

  delete: async (id: number): Promise<void> => {
    await api.delete(`/asignaturas/${id}`);
  },

  uploadCsv: async (file: File): Promise<any> => {
    const formData = new FormData();
    formData.append('file', file);
    const response = await api.post('/asignaturas/upload-csv', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return response.data;
  },

};
