// Orden elegido por el admin (categorías, productos y combos): el número más bajo se muestra primero

interface Ordenable {
  id: string;
  orden: number;
}

// Mueve un elemento de lugar y devuelve solo los que cambian de número, que son los que hay que guardar.
// La lista se numera 1, 2, 3...: así también se corrigen los números repetidos o salteados que hubiera.
export function reordenar(lista: Ordenable[], desde: number, hacia: number): Ordenable[] {
  const nueva = [...lista];
  const [movido] = nueva.splice(desde, 1);
  nueva.splice(hacia, 0, movido);

  return nueva.map((x, i) => ({ id: x.id, orden: i + 1, antes: x.orden }))
    .filter((x) => x.orden !== x.antes)
    .map(({ id, orden }) => ({ id, orden }));
}

// Número para agregar algo al final de la lista
export function siguienteOrden(lista: Pick<Ordenable, 'orden'>[]): number {
  return Math.max(0, ...lista.map((x) => x.orden)) + 1;
}
