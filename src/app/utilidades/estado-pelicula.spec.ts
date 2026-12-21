import { estadoPelicula } from './estado-pelicula';
import { esProxima } from './proximamente';

describe('estado de una película', () => {
  beforeEach(() => vi.setSystemTime(new Date('2026-12-21T12:00:00-03:00')));
  afterEach(() => vi.useRealTimers());

  it.each([
    [true, '2026-12-01', true, 'En cartel'],
    [true, '2026-12-01', false, 'Sin funciones'],
    [true, '2026-12-21', true, 'En cartel'], // se estrena hoy
    [true, '2026-12-22', true, 'Próximamente'], // aunque ya tenga funciones cargadas
    [false, '2026-12-01', true, 'Inactiva'], // inactiva gana siempre
    [false, '2026-12-22', false, 'Inactiva'],
  ])('activa: %s, estreno: %s, con funciones: %s -> %s', (activa, fecha_estreno, tieneFunciones, esperado) => {
    expect(estadoPelicula({ activa, fecha_estreno }, tieneFunciones)).toBe(esperado);
  });

  it('es próxima si no se estrenó y todavía no se puede comprar', () => {
    const pelicula = { id: 'a', fecha_estreno: '2026-12-22' };
    expect(esProxima(pelicula, new Set())).toBe(true);
    expect(esProxima(pelicula, new Set(['a']))).toBe(false); // en preventa: pasa a la cartelera
    expect(esProxima({ ...pelicula, fecha_estreno: '2026-12-21' }, new Set())).toBe(false); // se estrena hoy
  });
});
