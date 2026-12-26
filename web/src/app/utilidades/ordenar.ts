// Orden elegido por el admin (categorías, productos y combos). Mueve un elemento de lugar y devuelve los ids de TODA la lista en
// el orden nuevo: la API les pone los números 1, 2, 3...
export function reordenar(lista: { id: string }[], desde: number, hacia: number): string[] {
  const ids = lista.map((x) => x.id);
  const [movido] = ids.splice(desde, 1);
  ids.splice(hacia, 0, movido);
  return ids;
}
