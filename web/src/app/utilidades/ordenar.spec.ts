import { reordenar, siguienteOrden } from './ordenar';

describe('orden elegido por el admin', () => {
  const lista = [{ id: 'a', orden: 1 }, { id: 'b', orden: 2 }, { id: 'c', orden: 3 }];

  it('subir un lugar cambia solo a los dos que se cruzan', () => {
    expect(reordenar(lista, 1, 0)).toEqual([{ id: 'b', orden: 1 }, { id: 'a', orden: 2 }]);
  });

  it('dejarlo en el mismo lugar no guarda nada', () => {
    expect(reordenar(lista, 1, 1)).toEqual([]);
  });

  it('corrige los números repetidos o salteados', () => {
    const desprolija = [{ id: 'a', orden: 0 }, { id: 'b', orden: 0 }, { id: 'c', orden: 7 }];
    expect(reordenar(desprolija, 2, 1)).toEqual([{ id: 'a', orden: 1 }, { id: 'c', orden: 2 }, { id: 'b', orden: 3 }]);
  });

  it('no modifica la lista original', () => {
    const copia = structuredClone(lista);
    reordenar(lista, 0, 2);
    expect(lista).toEqual(copia);
  });

  it('siguienteOrden va después del más alto, y empieza en 1', () => {
    expect(siguienteOrden([{ orden: 4 }, { orden: 2 }])).toBe(5);
    expect(siguienteOrden([])).toBe(1);
  });
});
