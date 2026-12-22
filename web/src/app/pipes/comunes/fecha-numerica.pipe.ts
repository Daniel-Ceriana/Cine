import { Pipe, PipeTransform } from '@angular/core';

// Fecha suelta (columna date) con el año: '2026-12-29' -> '29/12/2026'
// Se lee el texto tal cual (sin new Date) para que la zona horaria no corra el día.
@Pipe({ name: 'fechaNumerica' })
export class FechaNumericaPipe implements PipeTransform {
  transform(fecha: string | null | undefined): string {
    return fecha ? fecha.split('-').reverse().join('/') : '';
  }
}
