const MINUTO = 60_000;
export const MINUTOS_LIMPIEZA = 30;

// Hasta cuándo ocupa la sala una función: película + limpieza, redondeado para arriba a 5 minutos (21:01 -> 21:05)
export function calcularFinBloqueo(inicio: Date, duracionMinutos: number): Date {
  const fin = inicio.getTime() + (duracionMinutos + MINUTOS_LIMPIEZA) * MINUTO;
  return new Date(Math.ceil(fin / (5 * MINUTO)) * 5 * MINUTO);
}
