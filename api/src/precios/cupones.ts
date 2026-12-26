import type { Cupon } from '@picture-house/compartido';

type DatosCupon = Pick<Cupon, 'tipo' | 'porcentaje' | 'edad_min' | 'edad_max' | 'activo' | 'created_at'>;

// Las funciones de esta carpeta son "puras": reciben todo lo que necesitan y devuelven un resultado, sin leer la base ni la hora.
// Por eso no son servicios de Nest, y se prueban sin levantar nada.

// El cupón que le corresponde a una cuenta: de los que cumple, el de mayor descuento (si empatan, el más viejo)
export function mejorCupon<C extends DatosCupon>(cupones: C[], cuenta: { edad: number; yaCompro: boolean }): C | null {
  const [mejor] = cupones
    .filter((c) => c.activo)
    .filter((c) =>
      c.tipo === 'primera_compra'
        ? !cuenta.yaCompro
        : c.edad_min !== null && cuenta.edad >= c.edad_min && (c.edad_max === null || cuenta.edad <= c.edad_max),
    )
    .sort((a, b) => b.porcentaje - a.porcentaje || a.created_at.localeCompare(b.created_at));
  return mejor ?? null;
}
