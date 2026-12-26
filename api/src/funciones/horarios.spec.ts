import { momentoAr } from '../comun/fechas-ar.js';
import { calcularFinBloqueo } from './horarios.js';

describe('calcularFinBloqueo', () => {
  it.each([
    [90, '22:00'], // justo
    [91, '22:05'], // redondea para arriba
    [95, '22:05'],
  ])('20:00 con una película de %i minutos ocupa la sala hasta las %s', (duracion, hasta) => {
    expect(calcularFinBloqueo(momentoAr('2026-12-26', '20:00'), duracion)).toEqual(momentoAr('2026-12-26', hasta));
  });
});
