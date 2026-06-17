export type TipoSalon = 'normal' | 'laboratorio' | 'sala_compu';

export const TIPOS_SALON: TipoSalon[] = ['normal', 'laboratorio', 'sala_compu'];

export const TIPO_SALON_LABEL: Record<TipoSalon, string> = {
  normal: 'Normal',
  laboratorio: 'Laboratorio',
  sala_compu: 'Sala de cómputo',
};

export interface Salon {
  id: number;
  nombre: string;
  capacidad_maxima: number | null;
  tipo: TipoSalon;
  esta_activo: boolean;
}
