import { diaSemanaAr } from '../comun/fechas-ar.js';

// Cuenta el día de la FUNCIÓN, no el de la compra: el precio no cambia según cuándo se compre
export function tiene2x1(inicio: Date, diasConPromocion: number[]): boolean {
  return diasConPromocion.includes(diaSemanaAr(inicio));
}

// De cada 2 butacas, una entrada es gratis
export function entradasGratis(butacas: number): number {
  return Math.floor(butacas / 2);
}
