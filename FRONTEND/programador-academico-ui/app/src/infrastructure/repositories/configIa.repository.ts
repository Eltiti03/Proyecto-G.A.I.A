import api from '../api/api';

export interface ConfigIA {
  prompt_base: string;
  claves: string[];
  claves_disponibles: string[];
}

export const ConfigIaRepository = {
  get: async (): Promise<ConfigIA> => {
    const { data } = await api.get('/config-ia/');
    return data;
  },
  update: async (datos: { prompt_base?: string; claves?: string[] }): Promise<ConfigIA> => {
    const { data } = await api.patch('/config-ia/', datos);
    return data;
  },
  restablecer: async (): Promise<ConfigIA> => {
    const { data } = await api.post('/config-ia/restablecer');
    return data;
  },
};

// Etiquetas legibles para las reglas duras (claves).
export const ETIQUETAS_CLAVES: Record<string, string> = {
  bloques_consecutivos: 'Horas de una materia consecutivas (sin huecos)',
  particiones: 'Particiones por horas (5h=3+2, 4h=2+2, etc.)',
  max_dos_dias: 'Una materia ocupa máximo 2 días',
  sabado_solo_noche: 'Sábado solo para grupos de la noche',
  extension_nocturna: 'Extensión nocturna (6-8 entre semana, sáb 6-11)',
};
