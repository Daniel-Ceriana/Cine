import { hoyAr, momentoAr, sumarDias } from '../comun/fechas-ar.js';

const HORA = 3_600_000;
const HORAS_CON_CAMBIOS = 4; // cuánto se dejan ver los cambios de los visitantes
const EMPIEZA_EL_DIA = 5; // las 5:00: a medianoche todavía hay funciones y gente comprando

// Qué día es para la demo: hasta las 5 de la mañana sigue siendo ayer
export function diaDemo(ahora: Date): string {
  return hoyAr(new Date(ahora.getTime() - EMPIEZA_EL_DIA * HORA));
}

// Lo que llegue primero: que empiece un día nuevo (hay que correr las fechas) o que pasen 4 horas desde el primer cambio
export function proximoReinicio({
  diaDatos,
  primerCambioAt,
}: {
  diaDatos: string;
  primerCambioAt: Date | null;
}): Date {
  const diaNuevo = momentoAr(sumarDias(diaDatos, 1), `0${EMPIEZA_EL_DIA}:00`);
  if (!primerCambioAt) return diaNuevo;
  const porCambios = new Date(primerCambioAt.getTime() + HORAS_CON_CAMBIOS * HORA);
  return porCambios < diaNuevo ? porCambios : diaNuevo;
}
