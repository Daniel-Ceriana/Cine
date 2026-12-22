import { FuncionConRelaciones } from '../modelos/funcion-model';
import { precioVigente } from './precio-funcion';

// Una función de una película que se estrena el 29/12, con preventa desde 5 días antes.
// Los tipos piden muchos campos que esta regla no usa: se cargan solo los que importan.
function funcion(cambios: { con_preventa?: boolean; dias_preventa?: number } = {}): FuncionConRelaciones {
  return {
    precio_base: 5000,
    con_preventa: cambios.con_preventa ?? true,
    peliculas: { fecha_estreno: '2026-12-29', dias_preventa: cambios.dias_preventa ?? 5, precio_preventa: 3500 },
  } as FuncionConRelaciones;
}

const alMediodiaDel = (fecha: string) => vi.setSystemTime(new Date(`${fecha}T12:00:00-03:00`));

describe('precioVigente', () => {
  afterEach(() => vi.useRealTimers());

  it('antes de la preventa no se vende, y dice qué día abre', () => {
    alMediodiaDel('2026-12-23');
    expect(precioVigente(funcion())).toEqual({ estado: 'no-abierta', precio: null, abreEl: '2026-12-24' });
  });

  it('el primer día de preventa ya se vende, al precio de preventa', () => {
    alMediodiaDel('2026-12-24');
    expect(precioVigente(funcion())).toMatchObject({ estado: 'preventa', precio: 3500 });
  });

  it('el día anterior al estreno sigue en preventa', () => {
    alMediodiaDel('2026-12-28');
    expect(precioVigente(funcion())).toMatchObject({ estado: 'preventa', precio: 3500 });
  });

  it('desde el día del estreno cuesta el precio normal, aunque la función tenga preventa', () => {
    alMediodiaDel('2026-12-29');
    expect(precioVigente(funcion())).toEqual({ estado: 'normal', precio: 5000, abreEl: null });
  });

  it('el cambio de precio ocurre a la medianoche de Argentina, no a la de UTC', () => {
    vi.setSystemTime(new Date('2026-12-29T02:59:00Z')); // 28/12 a las 23:59
    expect(precioVigente(funcion()).estado).toBe('preventa');
    vi.setSystemTime(new Date('2026-12-29T03:00:00Z')); // 29/12 a las 00:00
    expect(precioVigente(funcion()).estado).toBe('normal');
  });

  it('una función sin preventa no se vende hasta el estreno', () => {
    alMediodiaDel('2026-12-28');
    const esperado = { estado: 'no-abierta', precio: null, abreEl: '2026-12-29' };
    expect(precioVigente(funcion({ con_preventa: false }))).toEqual(esperado);
    expect(precioVigente(funcion({ dias_preventa: 0 }))).toEqual(esperado);
  });

  it('acepta los precios como texto, que es como llegan los decimales de la base', () => {
    alMediodiaDel('2026-12-29');
    const f = { ...funcion(), precio_base: '5000.50' as unknown as number };
    expect(precioVigente(f).precio).toBe(5000.5);
  });
});
