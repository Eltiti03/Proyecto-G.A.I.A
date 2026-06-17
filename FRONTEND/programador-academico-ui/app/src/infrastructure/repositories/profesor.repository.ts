import api from '../api/api';
import { IProfesorRepository } from '../../core/ports/profesor.repository.port';
import { Docente } from '../../core/entities/profesor.entity';
import { Programacion } from '../../core/entities/programacion.entity';
import { normalizeList, mapDocente } from '../mappers/profesor.mapper';

export class ProfesorRepository implements IProfesorRepository {
  async getProfesores(): Promise<Docente[]> {
    const res = await api.get('/docentes/');
    const list = normalizeList<any>(res.data);
    return list.map(mapDocente);
  }

  async getHorario(profesorId: number): Promise<Programacion[]> {
    const res = await api.get<Programacion[]>(`/consultas/horario-docente/${profesorId}`);
    return res.data || [];
  }

  async create(data: {
    nombre: string;
    correo: string;
    limite_horas?: number | null;
    observacion?: string;
  }): Promise<Docente> {
    const params: Record<string, any> = { nombre: data.nombre, correo: data.correo };
    if (data.limite_horas != null) params.limite_horas = data.limite_horas;
    if (data.observacion) params.observacion = data.observacion;
    const res = await api.post('/docentes/', null, { params });
    return mapDocente(res.data);
  }

  async update(id: number, data: Partial<Docente>): Promise<Docente> {
    const params: Record<string, any> = {};
    if (data.nombre !== undefined) params.nombre = data.nombre;
    if (data.correo !== undefined) params.correo = data.correo;
    if (data.limite_horas !== undefined) params.limite_horas = data.limite_horas;
    if (data.observacion !== undefined) params.observacion = data.observacion;
    const res = await api.patch(`/docentes/${id}`, null, { params });
    return mapDocente(res.data.datos ?? res.data);
  }

  async delete(id: number): Promise<void> {
    await api.delete(`/docentes/${id}`);
  }
}
