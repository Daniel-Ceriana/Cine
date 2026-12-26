import type { Desglose } from './desglose.js';

export interface ButacaCobrada {
  codigo: string;
  precio: number; // en dinero
  conPuntos: boolean;
}

// Cómo queda cada butaca al pagar. Todas las entradas valen lo mismo, así que es un orden fijo: las primeras se pagan con puntos,
// las últimas son las gratis del 2x1 y las del medio van en dinero. El recargo VIP se cobra siempre.
export function repartirButacas(
  butacas: { codigo: string; vip: boolean }[],
  precioEntrada: number,
  recargoVip: number,
  desglose: Pick<Desglose, 'conPuntos' | 'entradasGratis'>,
): ButacaCobrada[] {
  const desdeGratis = butacas.length - desglose.entradasGratis;
  return butacas.map(({ codigo, vip }, i) => {
    const conPuntos = i < desglose.conPuntos.entradas;
    const entrada = conPuntos || i >= desdeGratis ? 0 : precioEntrada;
    return { codigo, precio: redondear(entrada + (vip ? recargoVip : 0)), conPuntos };
  });
}

// Los reportes separan lo recaudado por entradas y por candy. El cupón se descuenta del total: acá se ve qué parte le toca al
// candy, en proporción a lo que se paga de él en dinero.
export function parteDelCandy(candyEnDinero: number, desglose: Pick<Desglose, 'total' | 'descuentoCupon'>): number {
  const antesDelCupon = desglose.total + desglose.descuentoCupon;
  return antesDelCupon === 0 ? 0 : redondear((desglose.descuentoCupon * candyEnDinero) / antesDelCupon);
}

const redondear = (importe: number) => Math.round(importe * 100) / 100;
