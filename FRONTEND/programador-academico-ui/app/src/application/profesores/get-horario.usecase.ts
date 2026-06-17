import { IProfesorRepository } from '../../core/ports/profesor.repository.port';
import { Programacion } from '../../core/entities/profesor.entity';

export class GetHorarioUseCase {
  constructor(private readonly profesorRepository: IProfesorRepository) {}

  async execute(profesorId: number): Promise<Programacion[]> {
    return this.profesorRepository.getHorario(profesorId);
  }
}
