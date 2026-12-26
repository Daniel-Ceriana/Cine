import { ConflictException, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { CodigoEjemplo, SeccionValidacion } from '@picture-house/compartido';
import { DataSource, EntityManager, LessThanOrEqual } from 'typeorm';
import { hoyAr } from '../comun/fechas-ar.js';
import { CompraItemEntidad } from '../compras/compra-item.entity.js';
import { CompraButaca } from '../compras/compra-butaca.entity.js';
import { Compra } from '../compras/compra.entity.js';
import type { VariablesEntorno } from '../configuracion/variables-entorno.js';
import { crearFuncionPorEmpezar } from '../datos/funcion-por-empezar.js';
import { FuncionEntidad } from '../funciones/funcion.entity.js';
import { PeliculaEntidad } from '../peliculas/pelicula.entity.js';
import { SalaEntidad } from '../salas/sala.entity.js';

const CANDADO = 20261227; // el del reinicio de la demo es otro (demo.service.ts)
const CANDY = [
  { nombre: 'Pochoclos grandes', cantidad: 1, precioUnitario: 8500 },
  { nombre: 'Gaseosa', cantidad: 2, precioUnitario: 3500 },
];

// En la demo, un código para probar la pantalla de validación. Los que vienen con los datos sirven un par de horas (un código vale desde
// una hora antes hasta que termina la función) y una sola vez por sector: si no queda ninguno, crea una compra de ejemplo.
@Injectable()
export class CodigoEjemploService {
  private readonly activo: boolean;

  constructor(
    private readonly dataSource: DataSource,
    config: ConfigService<VariablesEntorno, true>,
  ) {
    this.activo = config.get('MODO_DEMO', { infer: true }) === 'si';
  }

  obtener(seccion: SeccionValidacion): Promise<CodigoEjemplo> {
    if (!this.activo) throw new ConflictException({ mensaje: 'Los códigos de ejemplo son solo de la demo' });
    return this.dataSource.transaction(async (manager) => {
      // De a uno: si dos personas lo piden a la vez, la segunda espera y usa lo que creó la primera
      await manager.query('select pg_advisory_xact_lock($1)', [CANDADO]);
      return { codigo: (await this.vigente(manager, seccion)) ?? (await this.crear(manager)) };
    });
  }

  // Solo busca entre los de ejemplo (TEST-0001): el código de una compra real es de quien la hizo. No se pueden confundir, porque los
  // reales nunca tienen un cero (codigo-compra.ts). Se piden 10 minutos de margen, para llegar a usarlo.
  private async vigente(manager: EntityManager, seccion: SeccionValidacion): Promise<string | null> {
    const consulta = manager
      .createQueryBuilder(Compra, 'c')
      .innerJoin('c.funcion', 'f')
      .innerJoin('f.pelicula', 'p')
      .where(`c.codigo like 'TEST-0%' and c.estado = 'pagada' and f.activa`)
      .andWhere(`f.inicio <= now() + interval '1 hour'`)
      .andWhere(`f.inicio + make_interval(mins => p.duracionMinutos) > now() + interval '10 minutes'`)
      .andWhere(seccion === 'entrada' ? 'c.entradaValidadaAt is null' : 'c.candyEntregadoAt is null and c.tieneCandy')
      .orderBy('c.codigo');
    return (await consulta.getOne())?.codigo ?? null;
  }

  // Una entrada con candy, para que sirva en los dos sectores
  private async crear(manager: EntityManager): Promise<string | null> {
    const lugar = (await this.butacaLibre(manager)) ?? (await this.funcionNueva(manager));
    if (!lugar) return null;

    const [{ ultimo }] = await manager.query<{ ultimo: number }[]>(
      `select coalesce(max(substr(codigo, 6)::int), 0) as ultimo from compras where codigo ~ '^TEST-0[0-9]{3}$'`,
    );
    if (ultimo >= 999) return null; // el 1000 ya no empieza con cero. El reinicio vuelve la cuenta a cero
    const codigo = `TEST-${String(ultimo + 1).padStart(4, '0')}`;
    const candySubtotal = CANDY.reduce((suma, i) => suma + i.cantidad * i.precioUnitario, 0);
    const total = lugar.funcion.precioBase + candySubtotal;
    const compra = await manager.save(
      manager.create(Compra, {
        funcionId: lugar.funcion.id,
        codigo,
        nombre: 'Visitante de ejemplo',
        email: 'ejemplo@example.com',
        precioEntrada: lugar.funcion.precioBase,
        subtotal: total,
        total,
        tieneCandy: true,
        candySubtotal,
        estado: 'pagada',
        pagadaAt: new Date(),
        expiraAt: new Date(),
      }),
    );
    await manager.insert(CompraButaca, {
      compraId: compra.id,
      funcionId: lugar.funcion.id,
      butacaCodigo: lugar.butaca,
      precio: lugar.funcion.precioBase,
      conPuntos: false,
      estado: 'vendida',
    });
    await manager.insert(
      CompraItemEntidad,
      CANDY.map((i) => ({ ...i, compraId: compra.id })),
    );
    return codigo;
  }

  // Otra butaca en una función que ya tiene códigos de ejemplo: así se crea una función cada dos horas y no una por código
  private async butacaLibre(manager: EntityManager): Promise<{ funcion: FuncionEntidad; butaca: string } | null> {
    const [fila] = await manager.query<{ funcion_id: string; codigo: string }[]>(
      `select f.id as funcion_id, b.codigo
         from funciones f
         join peliculas p on p.id = f.pelicula_id
        cross join butacas b
        where f.activa and b.tipo = 'normal'
          and f.inicio <= now() + interval '1 hour'
          and f.inicio + make_interval(mins => p.duracion_minutos) > now() + interval '10 minutes'
          and exists (select from compras c where c.funcion_id = f.id and c.codigo like 'TEST-0%')
          and not exists (select from compra_butacas o
                           where o.funcion_id = f.id and o.butaca_codigo = b.codigo and o.estado in ('reservada', 'vendida'))
        order by f.inicio, b.fila desc, b.numero
        limit 1`,
    );
    if (!fila) return null;
    return { funcion: await manager.findOneByOrFail(FuncionEntidad, { id: fila.funcion_id }), butaca: fila.codigo };
  }

  private async funcionNueva(manager: EntityManager): Promise<{ funcion: FuncionEntidad; butaca: string } | null> {
    // Una para todo público, si hay: así la validación no muestra el aviso de edad
    const pelicula = await manager.findOne(PeliculaEntidad, {
      where: { activa: true, fechaEstreno: LessThanOrEqual(hoyAr()) },
      order: { restriccionEdad: 'ASC', nombre: 'ASC' },
    });
    if (!pelicula) return null;
    // La última primero: la 5 es la que la grilla de ejemplo deja libre
    for (const sala of await manager.find(SalaEntidad, { where: { activa: true }, order: { numero: 'DESC' } })) {
      const funcion = await crearFuncionPorEmpezar(manager, pelicula, sala.id);
      if (!funcion) continue;
      const [butaca] = await manager.query<{ codigo: string }[]>(
        `select codigo from butacas where tipo = 'normal' order by fila desc, numero limit 1`,
      );
      return { funcion, butaca: butaca.codigo };
    }
    return null; // todas las salas ocupadas: la pantalla no ofrece un ejemplo
  }
}
