import { CompraDetalle } from '../modelos/compra-model';
import { candyDe, listar, minutosYSegundos, mismasButacas, ordenarButacas } from './compra';

describe('utilidades de la compra', () => {
  it('ordena las butacas por número y no por letra', () => {
    expect(ordenarButacas(['A10', 'B1', 'A2'])).toEqual(['A2', 'A10', 'B1']);
  });

  it('dos selecciones son iguales aunque se hayan tocado en otro orden', () => {
    expect(mismasButacas(['A1', 'A2'], ['A2', 'A1'])).toBe(true);
    expect(mismasButacas(['A1'], ['A1', 'A2'])).toBe(false);
  });

  it('arma la lista de lo que cubren los puntos', () => {
    expect(listar(1, [{ nombre: 'Agua', cantidad: 0 }])).toBe('1 entrada');
    expect(listar(2, [{ nombre: 'Gaseosa', cantidad: 1 }])).toBe('2 entradas, 1 × Gaseosa');
    expect(listar(0, [])).toBe('');
  });

  it('muestra el tiempo que queda', () => {
    expect([300, 61, 9, 0].map(minutosYSegundos)).toEqual(['5:00', '1:01', '0:09', '0:00']);
  });

  it('el candy suma lo pagado en dinero y con puntos, y no repite lo que vino en un combo', () => {
    const compra = {
      compra_combos: [{ nombre: 'Combo Pareja', cantidad: 1 }],
      compra_items: [
        { nombre: 'Gaseosa', cantidad: 1, combo_nombre: null },
        { nombre: 'Gaseosa', cantidad: 2, combo_nombre: null },
        { nombre: 'Gaseosa', cantidad: 2, combo_nombre: 'Combo Pareja' },
      ],
    } as unknown as CompraDetalle;
    expect(candyDe(compra)).toEqual([{ nombre: 'Combo Pareja', cantidad: 1 }, { nombre: 'Gaseosa', cantidad: 3 }]);
  });
});
