import { IDashboardRepository } from '../../core/ports/dashboard.repository.port';
import { DashboardMetricsEntity } from '../../core/entities/dashboard.entity';
import api from '../api/api';

type ApiListResponse<T> = T[] | { results?: T[]; items?: T[]; data?: T[] };
function normalizeList<T>(payload: ApiListResponse<T>): T[] {
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload.results)) return payload.results;
  if (Array.isArray(payload.items)) return payload.items;
  if (Array.isArray(payload.data)) return payload.data;
  return [];
}

export class DashboardRepository implements IDashboardRepository {
  async getMetrics(): Promise<DashboardMetricsEntity> {
    const [docentesRes, asignaturasRes, programacionRes] = await Promise.all([
      api.get<ApiListResponse<unknown>>('/docentes/'),
      api.get<ApiListResponse<unknown>>('/asignaturas/'),
      api.get<ApiListResponse<any>>('/programacion/'),
    ]);

    const docentes = normalizeList(docentesRes.data).length;
    const asignaturas = normalizeList(asignaturasRes.data);
    const programacion = normalizeList(programacionRes.data);

    const asignaturasSistemas = asignaturas.filter(
      (a: any) => ['sistemas', 'mixto'].includes(a.programa?.toLowerCase())
    ).length;

    const asignaturasIndustrial = asignaturas.filter(
      (a: any) => ['industrial', 'mixto'].includes(a.programa?.toLowerCase())
    ).length;

    // Count distinct asignaturas that have ≥1 slot scheduled (not number of slots)
    const idsSistemas = new Set(
      asignaturas
        .filter((a: any) => ['sistemas', 'mixto'].includes(a.programa?.toLowerCase()))
        .map((a: any) => a.id)
    );
    const idsIndustrial = new Set(
      asignaturas
        .filter((a: any) => ['industrial', 'mixto'].includes(a.programa?.toLowerCase()))
        .map((a: any) => a.id)
    );

    const programadasSistemas = new Set(
      programacion
        .filter((p: any) => idsSistemas.has(p.asignatura?.id))
        .map((p: any) => p.asignatura?.id)
    ).size;

    const programadasIndustrial = new Set(
      programacion
        .filter((p: any) => idsIndustrial.has(p.asignatura?.id))
        .map((p: any) => p.asignatura?.id)
    ).size;

    return {
      profesoresActivos: docentes,
      asignaturasCreadas: asignaturas.length,
      asignaturasTotalSistemas: asignaturasSistemas,
      asignaturasProgramadasSistemas: programadasSistemas,
      asignaturasTotalIndustrial: asignaturasIndustrial,
      asignaturasProgramadasIndustrial: programadasIndustrial,
    };
  }
}
