import { hoyAr, sumarDias } from '../comun/fechas-ar.js';

interface DatosPrecio {
  precioBase: number;
  conPreventa: boolean;
  pelicula: { fechaEstreno: string; precioPreventa: number; diasPreventa: number };
}

// Cuánto sale hoy la entrada de una función (sin el recargo VIP). Desde el estreno, su precio. Antes, solo se venden las que
// tienen preventa, desde los días previos que diga la película y a su precio de preventa. null = la venta todavía no abrió.
export function precioVigente({ precioBase, conPreventa, pelicula }: DatosPrecio, hoy = hoyAr()): number | null {
  if (hoy >= pelicula.fechaEstreno) return precioBase;
  const abierta = conPreventa && pelicula.diasPreventa > 0 && hoy >= sumarDias(pelicula.fechaEstreno, -pelicula.diasPreventa);
  return abierta ? pelicula.precioPreventa : null;
}
