import { PeliculaModel } from '../modelos/pelicula-model';
import { hoyAr } from './fechas-ar';

export type EstadoPelicula = 'En cartel' | 'Próximamente' | 'Sin funciones' | 'Inactiva';

export const ESTADOS_PELICULA: EstadoPelicula[] = ['En cartel', 'Próximamente', 'Sin funciones', 'Inactiva'];

// En qué situación está una película, para el listado del admin.
// `tieneFunciones`: tiene alguna función activa por venir.
export function estadoPelicula(
  p: Pick<PeliculaModel, 'activa' | 'fecha_estreno'>,
  tieneFunciones: boolean,
): EstadoPelicula {
  if (!p.activa) return 'Inactiva';
  if (p.fecha_estreno > hoyAr()) return 'Próximamente';
  return tieneFunciones ? 'En cartel' : 'Sin funciones';
}
