export interface Programa {
  id: number;
  codigo: string;
  nombre: string;
  color: string;
  orden: number;
  esta_activo?: boolean;
}
