import { diaDemo, proximoReinicio } from './proximo-reinicio.js';

const ar = (texto: string) => new Date(`${texto}-03:00`);

describe('diaDemo', () => {
  it.each([
    ['2026-12-26T04:59', '2026-12-25'], // la madrugada todavía es del día anterior
    ['2026-12-26T05:00', '2026-12-26'],
    ['2026-12-26T23:30', '2026-12-26'], // en UTC ya es 27
  ])('%s -> %s', (momento, dia) => {
    expect(diaDemo(ar(momento))).toBe(dia);
  });
});

describe('proximoReinicio', () => {
  const diaDatos = '2026-12-26';

  it('sin cambios, a las 5 del día siguiente', () => {
    expect(proximoReinicio({ diaDatos, primerCambioAt: null })).toEqual(ar('2026-12-27T05:00'));
  });

  it('con cambios, 4 horas después del primero', () => {
    expect(proximoReinicio({ diaDatos, primerCambioAt: ar('2026-12-26T18:10') })).toEqual(
      ar('2026-12-26T22:10'),
    );
  });

  it('si el día nuevo llega antes que las 4 horas, gana el día nuevo', () => {
    expect(proximoReinicio({ diaDatos, primerCambioAt: ar('2026-12-27T03:00') })).toEqual(
      ar('2026-12-27T05:00'),
    );
  });
});
