export interface Asignatura {
  id?: number;
  nombre: string;
  nivel: number;
  programa: string;
  /** Programas a los que pertenece la materia (1 = normal, 2+ = mixta). Fuente: tabla puente. */
  programas: string[];
  creditos: number;
  horas: number;
  grupo: string;
  docente_id?: number | null;
  docente_nombre?: string | null;
  esta_activo?: boolean;
  horas_programadas?: number;
  compartida_con_id?: number | null;
  compartida_con_nombre?: string | null;
}
