import { reordenar } from './ordenar';

describe('orden elegido por el admin', () => {
  const lista = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];

  it.each([
    [1, 0, ['b', 'a', 'c']], // subir un lugar
    [1, 2, ['a', 'c', 'b']], // bajar un lugar
    [1, 1, ['a', 'b', 'c']],
  ])('mover del lugar %i al %i', (desde, hacia, esperado) => {
    expect(reordenar(lista, desde, hacia)).toEqual(esperado);
  });

  it('no modifica la lista original', () => {
    reordenar(lista, 0, 2);
    expect(lista).toEqual([{ id: 'a' }, { id: 'b' }, { id: 'c' }]);
  });
});
