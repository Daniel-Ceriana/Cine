import { momentoAr } from '../comun/fechas-ar.js';
import { mejorCupon } from './cupones.js';
import { calcularDesglose, DatosCompra } from './desglose.js';
import { entradasGratis, tiene2x1 } from './dos-por-uno.js';
import { mejorUsoDePuntos } from './uso-de-puntos.js';

const compra = (cambios: Partial<DatosCompra> = {}): DatosCompra => ({
  butacas: 2,
  butacasVip: 0,
  precioEntrada: 5000,
  recargoVip: 1000,
  productos: [],
  combos: [],
  hay2x1: false,
  conCuenta: true,
  cupon: null,
  costoEntradaPuntos: 5000,
  conPuntos: { entradas: 0, productos: {} },
  credito: 0,
  ...cambios,
});
const gaseosa = (cantidad: number) => ({ id: 'gaseosa', cantidad, precio: 3500, costoPuntos: 400 });

describe('mejorCupon', () => {
  const cupon = (datos: object) => ({
    nombre: '',
    tipo: 'rango_edad' as const,
    porcentaje: 10,
    edad_min: 0,
    edad_max: null as number | null,
    activo: true,
    created_at: '2026-01-01',
    ...datos,
  });
  const primera = { ...cupon({ nombre: 'primera', porcentaje: 20, edad_min: null }), tipo: 'primera_compra' as const };
  const jubilados = cupon({ nombre: 'jubilados', porcentaje: 30, edad_min: 51 });
  const jovenes = cupon({ nombre: 'jovenes', porcentaje: 15, edad_min: 18, edad_max: 25 });
  const todos = [primera, jubilados, jovenes];

  it.each([
    [30, false, 'primera'],
    [30, true, undefined],
    [50, true, undefined],
    [51, true, 'jubilados'], // las dos puntas se incluyen
    [51, false, 'jubilados'], // le tocan los dos: el de mayor descuento
    [17, true, undefined],
    [18, true, 'jovenes'],
    [25, true, 'jovenes'],
    [26, true, undefined],
  ])('con %i años y ya compró = %s: %s', (edad, yaCompro, esperado) => {
    expect(mejorCupon(todos, { edad, yaCompro })?.nombre).toBe(esperado);
  });

  it('no usa los inactivos y, si empatan, elige el más viejo', () => {
    expect(mejorCupon([{ ...jubilados, activo: false }], { edad: 60, yaCompro: true })).toBeNull();
    const nuevo = cupon({ nombre: 'nuevo', created_at: '2026-06-01' });
    const viejo = cupon({ nombre: 'viejo' });
    expect(mejorCupon([nuevo, viejo], { edad: 60, yaCompro: true })?.nombre).toBe('viejo');
  });
});

describe('2x1', () => {
  it.each([
    [0, 0],
    [1, 0],
    [2, 1],
    [3, 1],
    [4, 2],
    [8, 4],
  ])('con %i butacas, %i gratis', (butacas, gratis) => {
    expect(entradasGratis(butacas)).toBe(gratis);
  });

  it('cuenta el día de la función en hora argentina', () => {
    const MARTES = [2]; // el 29/12/2026 es martes
    expect(tiene2x1(momentoAr('2026-12-29', '20:00'), MARTES)).toBe(true);
    expect(tiene2x1(momentoAr('2026-12-29', '23:30'), MARTES)).toBe(true); // en UTC ya es miércoles
    expect(tiene2x1(momentoAr('2026-12-30', '00:30'), MARTES)).toBe(false); // la trasnoche ya es del miércoles
    expect(tiene2x1(momentoAr('2026-12-29', '20:00'), [])).toBe(false);
  });
});

describe('calcularDesglose', () => {
  it('sin beneficios: entradas, recargo VIP y candy', () => {
    const d = calcularDesglose(compra({ butacasVip: 1, productos: [gaseosa(2)], combos: [{ cantidad: 1, precio: 9000 }] }));
    expect(d).toMatchObject({
      entradas: 10_000,
      recargoVip: 1000,
      candy: 16_000,
      beneficio: null,
      total: 27_000,
      aPagar: 27_000,
    });
    expect(d.puntosGanados).toBe(27_000);
  });

  it('el 2x1 regala la entrada, no el recargo VIP, y vale también sin cuenta', () => {
    const d = calcularDesglose(compra({ hay2x1: true, butacasVip: 2, conCuenta: false }));
    expect(d).toMatchObject({ beneficio: '2x1', entradasGratis: 1, descuento2x1: 5000, total: 7000, puntosGanados: 0 });
  });

  it('con una sola butaca no hay 2x1: se usa el cupón', () => {
    const d = calcularDesglose(compra({ butacas: 1, hay2x1: true, cupon: { porcentaje: 20 } }));
    expect(d).toMatchObject({ beneficio: 'cupon', descartado: null, total: 4000 });
  });

  it('2x1 y cupón no se suman: gana el total más bajo y dice cuál se descartó', () => {
    const base = { hay2x1: true, cupon: { porcentaje: 20 } };
    expect(calcularDesglose(compra(base))).toMatchObject({
      beneficio: '2x1',
      descartado: 'cupon',
      descuentoCupon: 0,
      total: 5000,
    });
    // Con mucho candy conviene el cupón, porque alcanza a toda la compra
    const conCandy = calcularDesglose(compra({ ...base, combos: [{ cantidad: 2, precio: 14_000 }] }));
    expect(conCandy).toMatchObject({
      beneficio: 'cupon',
      descartado: '2x1',
      descuento2x1: 0,
      entradasGratis: 0,
      total: 30_400,
    });
  });

  it('si empatan, el 2x1: el cupón queda para otra compra', () => {
    expect(calcularDesglose(compra({ hay2x1: true, cupon: { porcentaje: 50 } })).beneficio).toBe('2x1');
  });

  it('los puntos no pagan la entrada que ya es gratis, ni el VIP, ni más unidades que las compradas', () => {
    const conPuntos = { entradas: 2, productos: { gaseosa: 5, 'no-esta': 1 } };
    const d = calcularDesglose(compra({ hay2x1: true, butacasVip: 1, productos: [gaseosa(2)], conPuntos }));
    expect(d.conPuntos).toEqual({ entradas: 1, productos: { gaseosa: 2 } });
    expect(d).toMatchObject({ puntosUsados: 5800, cubiertoConPuntos: 12_000, total: 1000 });
  });

  it('el cupón se calcula sobre lo que queda después de los puntos, y el crédito va al final', () => {
    const conPuntos = { entradas: 1, productos: {} };
    const d = calcularDesglose(compra({ cupon: { porcentaje: 20 }, conPuntos, credito: 1500 }));
    expect(d).toMatchObject({ descuentoCupon: 1000, total: 4000, creditoUsado: 1500, aPagar: 2500, puntosGanados: 2500 });
  });

  it('nunca da negativo: con crédito de sobra o un cupón del 100 % se paga 0', () => {
    expect(calcularDesglose(compra({ credito: 99_999 }))).toMatchObject({
      creditoUsado: 10_000,
      aPagar: 0,
      puntosGanados: 0,
    });
    expect(calcularDesglose(compra({ cupon: { porcentaje: 100 }, credito: 500 }))).toMatchObject({
      total: 0,
      creditoUsado: 0,
    });
  });

  it('sin cuenta ignora cupón, puntos y crédito; con el canje apagado, las entradas con puntos', () => {
    const pedido = { cupon: { porcentaje: 20 }, conPuntos: { entradas: 1, productos: {} }, credito: 500 };
    expect(calcularDesglose(compra({ ...pedido, conCuenta: false }))).toMatchObject({
      total: 10_000,
      puntosUsados: 0,
      aPagar: 10_000,
    });
    expect(calcularDesglose(compra({ ...pedido, costoEntradaPuntos: null })).puntosUsados).toBe(0);
  });

  it('redondea a centavos sin errores de decimales', () => {
    const d = calcularDesglose(compra({ butacas: 3, precioEntrada: 1000.1, cupon: { porcentaje: 33.33 } }));
    expect(d).toMatchObject({ entradas: 3000.3, descuentoCupon: 1000, total: 2000.3, puntosGanados: 2000 });
  });
});

describe('mejorUsoDePuntos', () => {
  const elegir = (datos: DatosCompra, saldo: number) => {
    const conPuntos = mejorUsoDePuntos(datos, saldo);
    return calcularDesglose({ ...datos, conPuntos });
  };

  it('con el saldo justo usa todo; con un punto menos, no', () => {
    expect(elegir(compra({ butacas: 1 }), 5000)).toMatchObject({ puntosUsados: 5000, total: 0 });
    expect(elegir(compra({ butacas: 1 }), 4999)).toMatchObject({ puntosUsados: 0, total: 5000 });
  });

  it('no gasta puntos si no bajan el total', () => {
    expect(mejorUsoDePuntos(compra({ cupon: { porcentaje: 100 } }), 50_000)).toEqual({ entradas: 0, productos: {} });
    expect(mejorUsoDePuntos(compra({ conCuenta: false }), 50_000)).toEqual({ entradas: 0, productos: {} });
  });

  it('agregar puntos puede cambiar cuál conviene: elige bien entre 2x1 y cupón', () => {
    const datos = compra({ hay2x1: true, cupon: { porcentaje: 40 } });
    expect(elegir(datos, 0)).toMatchObject({ beneficio: '2x1', total: 5000 });
    expect(elegir(datos, 5000)).toMatchObject({ beneficio: '2x1', total: 0, puntosUsados: 5000 });
  });

  it('da lo mismo que probar todas las combinaciones', () => {
    // Números "al azar" pero siempre los mismos, para que un error se pueda repetir
    let semilla = 7;
    const azar = (n: number) => (semilla = (semilla * 16_807) % 2_147_483_647) % n;

    for (let caso = 0; caso < 300; caso++) {
      const datos = compra({
        butacas: 1 + azar(4),
        butacasVip: azar(2),
        precioEntrada: 100 * (1 + azar(60)),
        hay2x1: azar(2) === 0,
        cupon: azar(2) === 0 ? { porcentaje: 5 * (1 + azar(20)) } : null,
        costoEntradaPuntos: azar(5) === 0 ? null : 100 * (1 + azar(50)),
        productos: ['a', 'b', 'c'].map((id) => ({
          id,
          cantidad: azar(4),
          precio: 100 * (1 + azar(50)),
          costoPuntos: azar(4) === 0 ? null : 50 * (1 + azar(20)),
        })),
      });
      const saldo = azar(9000);

      let mejor = { total: Infinity, puntosUsados: 0 };
      const [a, b, c] = datos.productos.map((p) => p.cantidad);
      for (let e = 0; e <= datos.butacas; e++)
        for (let i = 0; i <= a; i++)
          for (let j = 0; j <= b; j++)
            for (let k = 0; k <= c; k++) {
              const d = calcularDesglose({ ...datos, conPuntos: { entradas: e, productos: { a: i, b: j, c: k } } });
              if (d.puntosUsados > saldo) continue;
              if (d.total < mejor.total || (d.total === mejor.total && d.puntosUsados < mejor.puntosUsados)) mejor = d;
            }

      const { total, puntosUsados } = elegir(datos, saldo);
      expect({ caso, total, puntosUsados }).toEqual({ caso, total: mejor.total, puntosUsados: mejor.puntosUsados });
    }
  });

  it('con 10 productos canjeables responde enseguida (probando todas serían 11^10)', () => {
    const productos = Array.from({ length: 10 }, (_, i) => ({
      id: `p${i}`,
      cantidad: 10,
      precio: 1000 + i * 370,
      costoPuntos: 150 + i * 50,
    }));
    const inicio = performance.now();
    expect(elegir(compra({ butacas: 8, productos }), 30_000).puntosUsados).toBeLessThanOrEqual(30_000);
    expect(performance.now() - inicio).toBeLessThan(2000);
  });
});
