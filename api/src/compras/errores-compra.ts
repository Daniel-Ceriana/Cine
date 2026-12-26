import { ConflictException, NotFoundException } from '@nestjs/common';
import type { MotivoError, RespuestaError } from '@picture-house/compartido';
import { QueryFailedError } from 'typeorm';

// Los errores que la pantalla de compra trata distinto: además del mensaje llevan un `motivo`
const conMotivo = (motivo: MotivoError, mensaje: string, extra: Partial<RespuestaError> = {}) =>
  new ConflictException({ mensaje, motivo, ...extra } satisfies RespuestaError);

export const reservaVencida = () =>
  conMotivo('reserva_vencida', 'Se venció la reserva. Volvé a reservar tus butacas para seguir.');

export const calculoCambiado = () =>
  conMotivo(
    'calculo_cambiado',
    'Cambió el precio o algún beneficio de tu compra. No se te cobró nada: revisá la cuenta y confirmá.',
  );

export const edadInsuficiente = (edad: number) =>
  conMotivo('edad', `Esta película es +${edad}: tu cuenta no cumple la edad mínima para comprar la entrada.`);

export function butacasOcupadas(butacas: string[]) {
  const mensaje =
    butacas.length === 1
      ? `La butaca ${butacas[0]} ya no está disponible. Elegí otra.`
      : butacas.length > 1
        ? `Las butacas ${butacas.join(', ')} ya no están disponibles. Elegí otras.`
        : 'Alguna de las butacas elegidas ya no está disponible.';
  return conMotivo('butacas_ocupadas', mensaje, { butacas });
}

// Una reserva ajena contesta lo mismo que una que no existe: así no se puede averiguar si existe
export const reservaInexistente = () => new NotFoundException({ mensaje: 'La reserva no existe' });

// La base rechazó una butaca porque otra compra la tomó en el mismo instante (índice único compra_butacas_unica)
export function esButacaRepetida(e: unknown): boolean {
  return e instanceof QueryFailedError && (e.driverError as { constraint?: string }).constraint === 'compra_butacas_unica';
}
