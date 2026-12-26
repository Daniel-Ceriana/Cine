import { BadRequestException } from '@nestjs/common';
import { EsFecha } from '../validadores.js';

// Un período en días de Argentina, con los dos extremos incluidos
export class PeriodoDto {
  @EsFecha('La fecha "desde" no es válida')
  desde!: string;

  @EsFecha('La fecha "hasta" no es válida')
  hasta!: string;
}

export function exigirPeriodo({ desde, hasta }: { desde: string; hasta: string }): void {
  if (desde > hasta) {
    throw new BadRequestException({
      mensaje: 'La fecha "desde" no puede ser posterior a la fecha "hasta"',
      campo: 'desde',
    });
  }
}
