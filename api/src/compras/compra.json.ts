import type { CompraDetalle } from '@picture-house/compartido';
import { EntityManager, FindOptionsWhere } from 'typeorm';
import { Compra } from './compra.entity.js';
import { ordenarButacas } from './calculo.service.js';

// Compras con todo lo que muestra la entrada. relationLoadStrategy 'query': una consulta por relación en vez de un solo JOIN. Con
// tres listas a la vez, el JOIN devuelve todas las combinaciones (8 butacas × 5 productos × 2 combos = 80 filas para una compra).
export function buscarCompras(manager: EntityManager, where: FindOptionsWhere<Compra>): Promise<Compra[]> {
  return manager.find(Compra, {
    where,
    relations: { funcion: { pelicula: true, sala: true }, butacas: true, items: true, combos: true },
    relationLoadStrategy: 'query',
    order: { createdAt: 'DESC' },
  });
}

// Solo compras que se pagaron: las demás no tienen entrada que mostrar
export function aCompraDetalle(c: Compra): CompraDetalle {
  return {
    id: c.id,
    codigo: c.codigo,
    estado: c.estado as 'pagada' | 'cancelada',
    nombre: c.nombre!,
    email: c.email!,
    subtotal: c.subtotal,
    descuento_2x1: c.descuento2x1,
    descuento: c.descuento,
    total: c.total,
    cupon_nombre: c.cuponNombre,
    cupon_porcentaje: c.cuponPorcentaje,
    puntos_usados: c.puntosUsados,
    puntos_ganados: c.usuarioId ? puntosGanados(c) : 0,
    credito_usado: c.creditoUsado,
    tiene_candy: c.tieneCandy,
    candy_subtotal: c.candySubtotal,
    candy_descuento: c.candyDescuento,
    pagada_at: c.pagadaAt!.toISOString(),
    entrada_validada_at: c.entradaValidadaAt?.toISOString() ?? null,
    candy_entregado_at: c.candyEntregadoAt?.toISOString() ?? null,
    cancelada_at: c.canceladaAt?.toISOString() ?? null,
    cancelada_motivo: c.canceladaMotivo,
    created_at: c.createdAt.toISOString(),
    funciones: {
      inicio: c.funcion.inicio.toISOString(),
      idioma: c.funcion.idioma,
      peliculas: {
        nombre: c.funcion.pelicula.nombre,
        imagen_url: c.funcion.pelicula.imagenUrl,
        restriccion_edad: c.funcion.pelicula.restriccionEdad,
      },
      salas: { numero: c.funcion.sala.numero, formato: c.funcion.sala.formato },
    },
    compra_butacas: ordenarButacas(c.butacas.map((b) => b.butacaCodigo)).map((butaca_codigo) => ({ butaca_codigo })),
    compra_items: c.items.map((i) => ({
      nombre: i.nombre,
      cantidad: i.cantidad,
      precio_unitario: i.precioUnitario,
      puntos_unitarios: i.puntosUnitarios,
      combo_nombre: i.comboNombre,
    })),
    compra_combos: c.combos.map(({ nombre, cantidad }) => ({ nombre, cantidad })),
  };
}

// 1 punto por cada peso pagado en dinero. Se redondea a centavos antes de cortar los decimales: en JavaScript una resta puede dar
// 9,9999999 en vez de 10.
export function puntosGanados({ total, creditoUsado }: Pick<Compra, 'total' | 'creditoUsado'>): number {
  return Math.floor(Math.round((total - creditoUsado) * 100) / 100);
}
