export type DiaSemana = 'Lunes' | 'Martes' | 'Miercoles' | 'Jueves' | 'Viernes' | 'Sabado';

export type HoraValida =
  | '06:00:00' | '07:00:00' | '08:00:00' | '09:00:00'
  | '10:00:00' | '11:00:00' | '12:00:00' | '13:00:00'
  | '14:00:00' | '15:00:00' | '16:00:00' | '17:00:00'
  | '18:00:00' | '19:00:00' | '20:00:00' | '21:00:00';

export const DIAS_SEMANA: DiaSemana[] = ['Lunes', 'Martes', 'Miercoles', 'Jueves', 'Viernes', 'Sabado'];

export const HORAS_VALIDAS: HoraValida[] = [
  '06:00:00', '07:00:00', '08:00:00', '09:00:00',
  '10:00:00', '11:00:00', '12:00:00', '13:00:00',
  '14:00:00', '15:00:00', '16:00:00', '17:00:00',
  '18:00:00', '19:00:00', '20:00:00', '21:00:00',
];

export interface Programacion {
  id: number;
  dia_semana: string | null;
  hora_inicio: string | null;
  hora_fin: string | null;
  esta_activo: boolean;
  grupo_letra: string | null;
  docente: { id: number; nombre: string; correo: string; programa: string } | null;
  asignatura: { id: number; nombre: string; nivel: number; programa: string; grupo: string; horas: number; compartida_con_id?: number | null };
  salon?: { id: number; nombre: string; tipo: string } | null;
  /** Ids de todas las filas de 1h del bloque (lo inyecta CalendarGrid al abrir el menú). */
  _memberIds?: number[];
}
