import api from '../api/api';
import { Salon } from '../../core/entities/salon.entity';

export const SalonRepository = {
  getAll: async (): Promise<Salon[]> => {
    const { data } = await api.get('/salones/');
    return Array.isArray(data) ? data : [];
  },
  create: async (params: { nombre: string; capacidad_maxima?: number | null; tipo?: string }): Promise<Salon> => {
    const { data } = await api.post('/salones/', null, { params });
    return data;
  },
  update: async (id: number, params: Record<string, any>): Promise<Salon> => {
    const { data } = await api.patch(`/salones/${id}`, null, { params });
    return data;
  },
  delete: async (id: number): Promise<void> => {
    await api.delete(`/salones/${id}`);
  },
  uploadExcel: async (file: File): Promise<{ creados: number; actualizados: number }> => {
    const formData = new FormData();
    formData.append('file', file);
    const { data } = await api.post('/salones/upload-excel', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return data;
  },
};
