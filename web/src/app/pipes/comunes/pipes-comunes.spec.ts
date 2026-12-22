import { DuracionPipe } from './duracion.pipe';
import { FechaNumericaPipe } from './fecha-numerica.pipe';
import { DiaArPipe, FechaCortaArPipe } from './fechas-ar.pipes';
import { FiltrarPipe } from './filtrar.pipe';
import { PesosPipe } from './pesos.pipe';

// Un pipe es una clase con un método transform: se puede probar sin levantar Angular

describe('PesosPipe', () => {
  const pesos = new PesosPipe();

  it.each([
    [12500, '$ 12.500'],
    ['12500.50', '$ 12.500,5'], // los decimales de la base llegan como texto
    [0, '$ 0'], // gratis no es lo mismo que sin dato
    [null, ''],
    [undefined, ''],
  ])('%s -> "%s"', (monto, esperado) => {
    expect(pesos.transform(monto)).toBe(esperado);
  });
});

describe('DuracionPipe', () => {
  it.each([[135, '2 h 15 min'], [60, '1 h'], [45, '45 min'], [null, '']])('%s minutos -> "%s"', (minutos, esperado) => {
    expect(new DuracionPipe().transform(minutos)).toBe(esperado);
  });
});

describe('pipes de fecha', () => {
  it('una fecha suelta no se corre de día', () => {
    expect(new FechaNumericaPipe().transform('2026-12-29')).toBe('29/12/2026');
    expect(new FechaCortaArPipe().transform('2026-12-29')).toBe('mar 29/12');
    expect(new DiaArPipe().transform('2026-12-29')).toContain('29 de diciembre');
  });

  it('un momento completo muestra el día de Argentina', () => {
    expect(new FechaCortaArPipe().transform('2026-12-30T01:00:00Z')).toBe('mar 29/12');
  });
});

describe('FiltrarPipe', () => {
  const filtrar = new FiltrarPipe();
  const peliculas = [
    { nombre: 'El Último Proyector', destacada: true, generos: [{ nombre: 'Drama' }] },
    { nombre: 'Cortina Roja', destacada: false, generos: [{ nombre: 'Melodrama' }, { nombre: 'Musical' }] },
  ];
  const nombres = (lista: typeof peliculas) => lista.map((p) => p.nombre);

  it('ignora mayúsculas, tildes y espacios de más', () => {
    expect(nombres(filtrar.transform(peliculas, '  ULTIMO ', ['nombre']))).toEqual(['El Último Proyector']);
  });

  it('busca adentro de las listas, como los géneros', () => {
    expect(nombres(filtrar.transform(peliculas, 'musical', ['generos.nombre']))).toEqual(['Cortina Roja']);
  });

  it('exacto distingue Drama de Melodrama', () => {
    expect(filtrar.transform(peliculas, 'drama', ['generos.nombre'])).toHaveLength(2);
    expect(nombres(filtrar.transform(peliculas, 'drama', ['generos.nombre'], true))).toEqual(['El Último Proyector']);
  });

  it('con true se queda con los que tienen el campo en true', () => {
    expect(nombres(filtrar.transform(peliculas, true, ['destacada']))).toEqual(['El Último Proyector']);
  });

  it.each(['', null, undefined, false])('sin filtro (%s) devuelve todo', (termino) => {
    expect(filtrar.transform(peliculas, termino, ['nombre'])).toHaveLength(2);
  });

  it('sin lista devuelve una lista vacía, y un campo que no existe no rompe', () => {
    expect(filtrar.transform(null, 'x', ['nombre'])).toEqual([]);
    expect(filtrar.transform(peliculas, 'x', ['no.existe'])).toEqual([]);
  });
});
