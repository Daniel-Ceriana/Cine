import { Pipe, PipeTransform } from '@angular/core';

const MESES = ['ENE', 'FEB', 'MAR', 'ABR', 'MAY', 'JUN', 'JUL', 'AGO', 'SEP', 'OCT', 'NOV', 'DIC'];

// Fecha de estreno (columna date, 'AAAA-MM-DD') -> día y mes cortos, como en un cartel de cine.
// '2026-12-29' -> '29 DIC'   ·   '2027-01-06' -> '6 ENE'
// Se lee el texto tal cual (sin new Date) para que la zona horaria no corra el día.
@Pipe({ name: 'estreno' })
export class EstrenoPipe implements PipeTransform {
  transform(fecha: string | null | undefined): string {
    if (!fecha) return '';

    const [, mes, dia] = fecha.split('-');
    return `${Number(dia)} ${MESES[Number(mes) - 1]}`;
  }
}
