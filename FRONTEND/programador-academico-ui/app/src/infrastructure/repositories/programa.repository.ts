import api from '../api/api';
import { Programa } from '../../core/entities/programa.entity';

export const ProgramaRepository = {
  getAll: async (): Promise<Programa[]> => {
    const { data } = await api.get('/programas/');
    return Array.isArray(data) ? data : [];
  },
  create: async (nombre: string, color?: string): Promise<Programa> => {
    const params: Record<string, any> = { nombre };
    if (color) params.color = color;
    const { data } = await api.post('/programas/', null, { params });
    return data;
  },
  update: async (id: number, params: Partial<Pick<Programa, 'nombre' | 'color' | 'orden'>>): Promise<Programa> => {
    const { data } = await api.patch(`/programas/${id}`, null, { params });
    return data;
  },
  delete: async (id: number): Promise<void> => {
    await api.delete(`/programas/${id}`);
  },
};
