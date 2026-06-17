export interface Docente {
  id: number;
  nombre: string;
  correo: string;
  limite_horas: number | null;       // tope manual, null = sin límite
  horas_calculadas: number;          // sum(asignatura.horas) desde programaciones
  horas_display: number;             // limite_horas ?? horas_calculadas
  horas_sistemas_calculadas: number;
  horas_industrial_calculadas: number;
  horas_por_programa?: Record<string, number>;   // { codigo: horas } solo de sus programas

  observacion?: string;
  programa: string;                  // 'sistemas' | 'industrial' | 'mixto' — derivado
  esta_activo: boolean;
  horas_programadas?: number;        // slots activos en el calendario
}
