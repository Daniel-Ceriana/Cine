import type { SeccionValidacion } from '@picture-house/compartido';
import { momentoLegible } from '../comun/fechas-ar.js';

const MINUTO = 60_000;
const MINUTOS_ANTES = 60; // desde cuándo se puede entrar o retirar el candy

interface DatosValidacion {
  estado: string;
  canceladaMotivo: 'cliente' | 'cine' | null;
  tieneCandy: boolean;
  entradaValidadaAt: Date | null;
  candyEntregadoAt: Date | null;
  funcion: { inicio: Date; activa: boolean; pelicula: { duracionMinutos: number } };
}

// Por qué no se puede usar el código en un sector, o null si se puede. Función pura: se prueba sin base y con la hora que se quiera.
// Si ya se usó en ese sector no dice nada del horario: lo que importa es quién y cuándo, y eso lo arma el servicio.
export function motivoParaNoValidar(c: DatosValidacion, seccion: SeccionValidacion, ahora = new Date()): string | null {
  if (c.canceladaMotivo === 'cine' || !c.funcion.activa) return 'El cine canceló la función';
  if (c.estado === 'cancelada') return 'La compra fue cancelada';
  if (c.estado !== 'pagada') return 'La compra no está paga';
  if (seccion === 'candy' && !c.tieneCandy) return 'Esta compra no incluye productos del candy';
  if (seccion === 'entrada' ? c.entradaValidadaAt : c.candyEntregadoAt) return null;

  const desde = new Date(c.funcion.inicio.getTime() - MINUTOS_ANTES * MINUTO);
  if (ahora < desde) return `Todavía es pronto: se puede validar desde el ${momentoLegible(desde)}`;
  const fin = c.funcion.inicio.getTime() + c.funcion.pelicula.duracionMinutos * MINUTO;
  return ahora.getTime() > fin ? 'La función ya terminó' : null;
}
