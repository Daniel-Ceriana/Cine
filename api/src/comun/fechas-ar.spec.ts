import { edad, esFechaReal, hoyAr } from './fechas-ar.js';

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
