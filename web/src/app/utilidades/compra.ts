import { CompraDetalle } from '../modelos/compra-model';

// 'A2' antes que 'A10'
export const ordenarButacas = (codigos: string[]): string[] =>
  [...codigos].sort((a, b) => a.localeCompare(b, 'es', { numeric: true }));

export const mismasButacas = (a: string[], b: string[]): boolean => ordenarButacas(a).join() === ordenarButacas(b).join();

// 1, 'entrada' -> '1 entrada'   ·   2, 'entrada' -> '2 entradas'
export const contar = (n: number, que: string): string => `${n.toLocaleString('es-AR')} ${que}${n === 1 ? '' : 's'}`;

// '2 entradas, 1 × Gaseosa'
export function listar(entradas: number, productos: { nombre: string; cantidad: number }[]): string {
  return [
    ...(entradas > 0 ? [contar(entradas, 'entrada')] : []),
    ...productos.filter((p) => p.cantidad > 0).map((p) => `${p.cantidad} × ${p.nombre}`),
  ].join(', ');
}

// 299 -> '4:59'
export const minutosYSegundos = (segundos: number): string =>
  `${Math.floor(segundos / 60)}:${String(segundos % 60).padStart(2, '0')}`;

// Candy de una compra: primero los combos y después los productos sueltos, sumando lo pagado en dinero y lo canjeado con puntos.
// Los productos que vinieron dentro de un combo no se repiten: ya están en el combo.
export function candyDe(compra: CompraDetalle): { nombre: string; cantidad: number }[] {
  const porNombre = new Map<string, number>();
  for (const { nombre, cantidad } of [...compra.compra_combos, ...compra.compra_items.filter((i) => !i.combo_nombre)]) {
    porNombre.set(nombre, (porNombre.get(nombre) ?? 0) + cantidad);
  }
  return [...porNombre].map(([nombre, cantidad]) => ({ nombre, cantidad }));
}
