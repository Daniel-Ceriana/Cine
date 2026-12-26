import { precioVigente } from './precio-vigente.js';
import { parteDelCandy, repartirButacas } from './reparto.js';

describe('precio vigente de una entrada', () => {
  const pelicula = { fechaEstreno: '2027-01-10', precioPreventa: 3500, diasPreventa: 5 };
  it.each([
    ['desde el estreno, el de la función', '2027-01-10', true, 5000],
    ['en preventa, el de la película', '2027-01-09', true, 3500],
    ['el primer día de preventa', '2027-01-05', true, 3500],
    ['antes de que abra la preventa', '2027-01-04', true, null],
    ['antes del estreno, si la función no tiene preventa', '2027-01-09', false, null],
  ])('%s', (_caso, hoy, conPreventa, esperado) => {
    expect(precioVigente({ precioBase: 5000, conPreventa, pelicula }, hoy)).toBe(esperado);
  });
});

describe('cómo se reparte la cuenta entre las butacas', () => {
  const butacas = ['A1', 'A2', 'A3', 'R1'].map((codigo) => ({ codigo, vip: codigo[0] === 'R' }));

  it('primero las de puntos, al final las gratis, y el recargo VIP siempre se cobra', () => {
    const cobradas = repartirButacas(butacas, 5000, 1000, { conPuntos: { entradas: 1, productos: {} }, entradasGratis: 2 });
    expect(cobradas).toEqual([
      { codigo: 'A1', precio: 0, conPuntos: true },
      { codigo: 'A2', precio: 5000, conPuntos: false },
      { codigo: 'A3', precio: 0, conPuntos: false },
      { codigo: 'R1', precio: 1000, conPuntos: false },
    ]);
  });

  it('al candy le toca su proporción del cupón', () => {
    expect(parteDelCandy(2500, { total: 8000, descuentoCupon: 2000 })).toBe(500);
    expect(parteDelCandy(0, { total: 8000, descuentoCupon: 2000 })).toBe(0);
    expect(parteDelCandy(0, { total: 0, descuentoCupon: 0 })).toBe(0); // todo pagado con puntos
  });
});
