import { Docente } from '../entities/profesor.entity';
import { Programacion } from '../entities/programacion.entity';

export interface IProfesorRepository {
  getProfesores(): Promise<Docente[]>;
  getHorario(profesorId: number): Promise<Programacion[]>;
}
