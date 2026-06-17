export interface GrupoSemestre {
  id: number;
  programa: string;
  nivel: number;
  letra: string;
  jornada: 'diurna' | 'nocturna';
}
