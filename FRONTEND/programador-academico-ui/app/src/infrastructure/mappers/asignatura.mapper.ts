import { Asignatura } from '../../core/entities/asignatura.entity';

export const mapAsignatura = (apiPayload: any): Asignatura => ({
  id: apiPayload.id,
  nombre: apiPayload.nombre || '',
  nivel: apiPayload.nivel ?? 0,
  programa: apiPayload.programa || '',
  programas: Array.isArray(apiPayload.programas) && apiPayload.programas.length
    ? apiPayload.programas
    : (apiPayload.programa && apiPayload.programa !== 'mixto' ? [apiPayload.programa] : []),
  creditos: apiPayload.creditos ?? 0,
  horas: apiPayload.horas ?? 0,
  grupo: apiPayload.grupo || '',
  docente_id: apiPayload.docente_id ?? null,
  docente_nombre: apiPayload.docente_nombre ?? null,
  esta_activo: apiPayload.esta_activo ?? true,
  horas_programadas: apiPayload.horas_programadas ?? 0,
  compartida_con_id: apiPayload.compartida_con_id ?? null,
  compartida_con_nombre: apiPayload.compartida_con_nombre ?? null,
});

export const mapAsignaturas = (payload: any): Asignatura[] => {
  if (Array.isArray(payload)) return payload.map(mapAsignatura);
  if (payload && Array.isArray(payload.data)) return payload.data.map(mapAsignatura);
  if (payload && Array.isArray(payload.results)) return payload.results.map(mapAsignatura);
  return [];
};
