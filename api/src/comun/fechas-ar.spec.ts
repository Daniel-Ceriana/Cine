import { edad, esFechaReal, hoyAr, momentoAr, momentoLegible, partesAr, sumarDias } from './fechas-ar.js';

describe('fechas en hora argentina', () => {
  it('a la noche sigue siendo hoy, aunque en UTC ya sea mañana', () => {
    expect(hoyAr(new Date('2026-12-23T01:30:00Z'))).toBe('2026-12-22');
    expect(hoyAr(new Date('2026-12-23T03:00:00Z'))).toBe('2026-12-23');
  });

  it('la edad cambia el día del cumpleaños, no antes', () => {
    expect(edad('2008-05-10', '2026-05-09')).toBe(17);
    expect(edad('2008-05-10', '2026-05-10')).toBe(18);
  });

  it.each([
    ['2024-02-29', true],
    ['2026-02-29', false],
    ['2026-13-01', false],
    ['20/04/1995', false],
  ])('%s existe: %s', (texto, esperado) => {
    expect(esFechaReal(texto)).toBe(esperado);
  });
});

describe('horarios de las funciones', () => {
  it('las 21:30 de Argentina ya son el día siguiente en UTC', () => {
    const momento = momentoAr('2026-12-31', '21:30');
    expect(momento.toISOString()).toBe('2027-01-01T00:30:00.000Z');
    expect(partesAr(momento)).toEqual({ fecha: '2026-12-31', hora: '21:30' });
    expect(momentoLegible(momento)).toBe('31/12/2026 21:30');
  });

  it('la medianoche es 00:00, no 24:00', () => {
    expect(partesAr(momentoAr('2026-12-26', '00:00'))).toEqual({ fecha: '2026-12-26', hora: '00:00' });
  });

  it('suma días cambiando de mes y de año', () => {
    expect(sumarDias('2026-12-31', 1)).toBe('2027-01-01');
    expect(sumarDias('2028-03-01', -1)).toBe('2028-02-29');
  });
});
