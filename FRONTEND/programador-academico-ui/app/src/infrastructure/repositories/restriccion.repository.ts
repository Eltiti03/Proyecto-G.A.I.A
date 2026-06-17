import api from '../api/api';

export interface Restriccion {
  id: number;
  texto: string;
  clave: string | null;
  forma: string | null;
  resumen: string | null;
  origen: string;
  esta_activo: boolean;
  es_dura: boolean;
}

export interface Interpretacion {
  forma: Record<string, any> | null;
  resumen: string;
  conflictos: { restriccion: string; motivo: string }[];
}

export const RestriccionRepository = {
  getAll: async (): Promise<Restriccion[]> => {
    const { data } = await api.get('/restricciones/');
    return Array.isArray(data) ? data : [];
  },
  interpretar: async (texto: string): Promise<Interpretacion> => {
    const { data } = await api.post('/restricciones/interpretar', null, { params: { texto } });
    return data;
  },
  create: async (
    texto: string,
    opts?: { forma?: string | null; resumen?: string; origen?: string },
  ): Promise<Restriccion> => {
    const params: Record<string, any> = { texto };
    if (opts?.forma !== undefined && opts.forma !== null) params.forma = opts.forma;
    if (opts?.resumen) params.resumen = opts.resumen;
    if (opts?.origen) params.origen = opts.origen;
    const { data } = await api.post('/restricciones/', null, { params });
    return data;
  },
  update: async (id: number, params: { texto?: string; esta_activo?: boolean }): Promise<Restriccion> => {
    const { data } = await api.patch(`/restricciones/${id}`, null, { params });
    return data;
  },
  delete: async (id: number): Promise<void> => {
    await api.delete(`/restricciones/${id}`);
  },
};
