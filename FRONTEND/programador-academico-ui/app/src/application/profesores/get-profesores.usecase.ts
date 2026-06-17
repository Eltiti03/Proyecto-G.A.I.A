import { IProfesorRepository } from '../../core/ports/profesor.repository.port';
import { Docente } from '../../core/entities/profesor.entity';

export class GetProfesoresUseCase {
  constructor(private readonly profesorRepository: IProfesorRepository) {}

  async execute(): Promise<Docente[]> {
    return this.profesorRepository.getProfesores();
  }
}
