import { Docente } from '../../core/entities/profesor.entity';

type ApiListResponse<T> = T[] | { results?: T[]; items?: T[]; data?: T[] };

export const normalizeList = <T>(payload: ApiListResponse<T>): T[] => {
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload.results)) return payload.results;
  if (Array.isArray(payload.items)) return payload.items;
  if (Array.isArray(payload.data)) return payload.data;
  return [];
};

export const mapDocente = (api: any): Docente => ({
  id: api.id,
  nombre: api.nombre,
  correo: api.correo || '',
  limite_horas: api.limite_horas ?? null,
  horas_calculadas: api.horas_calculadas ?? 0,
  horas_display: api.horas_display ?? api.horas_calculadas ?? 0,
  horas_sistemas_calculadas: api.horas_sistemas_calculadas ?? 0,
  horas_industrial_calculadas: api.horas_industrial_calculadas ?? 0,
  horas_por_programa: api.horas_por_programa ?? {},
  observacion: api.observacion || '',
  programa: api.programa || 'mixto',
  esta_activo: api.esta_activo ?? true,
  horas_programadas: api.horas_programadas ?? 0,
});
