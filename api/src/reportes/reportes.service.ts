import { Injectable } from '@nestjs/common';
import type { FilaOcupacion, FilaRanking, FilaReporte, Rankings } from '@picture-house/compartido';
import { DataSource } from 'typeorm';
import { momentoAr, sumarDias } from '../comun/fechas-ar.js';
import { exigirPeriodo, PeriodoDto } from '../comun/dto/periodo.dto.js';

const ZONA = `'America/Argentina/Buenos_Aires'`;
const PUESTOS = 5;

// Las consultas de ventas del admin. Van en SQL y no con el repositorio: agrupar, sumar y cruzar resultados es justo lo que SQL hace
// bien, y acá no hay entidades que devolver, solo números. Los datos van siempre como parámetros ($1, $2), nunca pegados al texto.
// Postgres devuelve los numeric y los count como texto, para no perder precisión: ::float y ::int los traen como números.
@Injectable()
export class ReportesService {
  constructor(private readonly dataSource: DataSource) {}

  // Facturación por día. Una venta cuenta el día en que se pagó, aunque después se cancele; la cancelación resta el día en que se
  // hizo. Así un día ya cerrado no cambia. Lo que nunca se pagó no cuenta.
  facturacion(periodo: PeriodoDto): Promise<FilaReporte[]> {
    return this.dataSource.query<FilaReporte[]>(
      `with
       -- Cada compra pagada, con sus butacas ya contadas (si se canceló, las suyas quedaron liberadas). Contarlas acá y no con un
       -- JOIN en la suma evita que el total de una compra de 3 butacas se sume 3 veces.
       pagadas as (
         select (c.pagada_at at time zone ${ZONA})::date    as dia_pago,
                (c.cancelada_at at time zone ${ZONA})::date as dia_cancelacion,
                c.total, c.credito_usado,
                c.candy_subtotal - c.candy_descuento as candy,
                -- las butacas gratis no están marcadas una por una: salen de cuánto se descontó
                coalesce(round(c.descuento_2x1 / nullif(c.precio_entrada, 0)), 0) as gratis,
                b.entradas, b.con_puntos
           from compras c
           cross join lateral (
             select count(*) as entradas, count(*) filter (where cb.con_puntos) as con_puntos
               from compra_butacas cb
              where cb.compra_id = c.id and cb.estado in ('vendida', 'liberada')
           ) b
          where c.pagada_at is not null
            and ((c.pagada_at >= $1 and c.pagada_at < $2) or (c.cancelada_at >= $1 and c.cancelada_at < $2))
       ),
       ventas as (
         select dia_pago as dia, count(*) as compras, sum(entradas) as entradas, sum(con_puntos) as con_puntos,
                sum(gratis) as gratis, sum(total) as total, sum(candy) as candy, sum(credito_usado) as credito
           from pagadas where dia_pago between $3 and $4 group by 1
       ),
       cancelaciones as (
         select dia_cancelacion as dia, count(*) as compras, sum(entradas) as entradas, sum(total) as total
           from pagadas where dia_cancelacion between $3 and $4 group by 1
       )
       -- full join: un día puede tener solo ventas, solo cancelaciones o las dos
       select to_char(dia, 'YYYY-MM-DD')                             as dia,
              coalesce(v.compras, 0)::int                            as compras,
              coalesce(v.entradas, 0)::int                           as entradas,
              coalesce(v.con_puntos, 0)::int                         as entradas_con_puntos,
              coalesce(v.gratis, 0)::int                             as entradas_2x1,
              coalesce(v.total - v.candy, 0)::float                  as ventas_entradas,
              coalesce(v.candy, 0)::float                            as ventas_candy,
              coalesce(v.total, 0)::float                            as ventas_total,
              coalesce(v.credito, 0)::float                          as credito_usado,
              coalesce(v.total - v.credito, 0)::float                as cobrado_dinero,
              coalesce(x.compras, 0)::int                            as canceladas,
              coalesce(x.entradas, 0)::int                           as entradas_canceladas,
              coalesce(x.total, 0)::float                            as cancelado,
              (coalesce(v.total, 0) - coalesce(x.total, 0))::float   as neto
         from ventas v
         full join cancelaciones x using (dia)
        order by dia`,
      [...limites(periodo), periodo.desde, periodo.hasta],
    );
  }

  // Los más vendidos. Acá el período es el del día de la FUNCIÓN (lo que la gente fue o va a ver) y las canceladas no cuentan.
  // Los productos y combos se agrupan por el nombre que tenían al comprar: renombrar uno no cambia lo que ya se vendió.
  async rankings(periodo: PeriodoDto): Promise<Rankings> {
    const parametros = [...limites(periodo), PUESTOS];
    const consultar = (que: string, cantidad: string, desde: string) =>
      this.dataSource.query<FilaRanking[]>(
        `select ${que} as nombre, ${cantidad}::int as cantidad
           from compras c
           join funciones f on f.id = c.funcion_id
           ${desde}
          where c.estado = 'pagada' and f.inicio >= $1 and f.inicio < $2
          group by ${que}
          order by cantidad desc, nombre
          limit $3`,
        parametros,
      );
    // Lo que se pega en el texto son estas constantes, no datos de quien consulta
    const [peliculas, productos, combos] = await Promise.all([
      consultar(
        'p.nombre',
        'count(*)',
        `join peliculas p on p.id = f.pelicula_id
         join compra_butacas cb on cb.compra_id = c.id and cb.estado = 'vendida'`,
      ),
      consultar(
        'i.nombre',
        'sum(i.cantidad)',
        'join compra_items i on i.compra_id = c.id and i.combo_nombre is null',
      ),
      consultar('k.nombre', 'sum(k.cantidad)', 'join compra_combos k on k.compra_id = c.id'),
    ]);
    return { peliculas, productos, combos };
  }

  // Cuánto se llenan las salas por día de la semana y hora. Solo funciones que ya empezaron: las que siguen a la venta bajarían el
  // promedio. Una función sin ventas también cuenta (left join): es una sala vacía.
  async ocupacion(periodo: PeriodoDto): Promise<FilaOcupacion[]> {
    return this.dataSource.query<FilaOcupacion[]>(
      `with por_funcion as (
         select f.inicio at time zone ${ZONA} as inicio, count(cb.id) as vendidas
           from funciones f
           left join compra_butacas cb on cb.funcion_id = f.id and cb.estado = 'vendida'
          where f.activa and f.inicio <= now() and f.inicio >= $1 and f.inicio < $2
          group by f.id
       )
       select extract(isodow from inicio)::int as dia_semana,
              extract(hour from inicio)::int   as hora,
              count(*)::int                    as funciones,
              sum(vendidas)::int               as vendidas,
              (count(*) * (select count(*) from butacas))::int as capacidad -- todas las salas tienen el mismo plano
         from por_funcion
        group by 1, 2
        order by 1, 2`,
      limites(periodo),
    );
  }
}

// Desde el primer minuto del primer día hasta el primero del día siguiente al último, en hora argentina. Se compara el momento tal
// como está guardado, sin convertir cada fila: así la base puede usar los índices.
function limites(periodo: PeriodoDto): [Date, Date] {
  exigirPeriodo(periodo);
  return [momentoAr(periodo.desde, '00:00'), momentoAr(sumarDias(periodo.hasta, 1), '00:00')];
}
