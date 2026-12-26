import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import type { CalculoCompra, CambioButaca, EleccionCompra, Reserva } from '@picture-house/compartido';
import { DataSource, EntityManager, In, Not } from 'typeorm';
import type { UsuarioSesion } from '../auth/usuario-sesion.js';
import { edad } from '../comun/fechas-ar.js';
import { FuncionEntidad } from '../funciones/funcion.entity.js';
import { leerReglas } from '../reglas-venta/leer-reglas.js';
import { Usuario } from '../usuarios/usuario.entity.js';
import { CalculoService, CuentaCompra, ordenarButacas } from './calculo.service.js';
import { generarCodigo } from './codigo-compra.js';
import { CompraButaca } from './compra-butaca.entity.js';
import { Compra } from './compra.entity.js';
import { aCompraDetalle, buscarCompras } from './compra.json.js';
import { butacasOcupadas, edadInsuficiente, esButacaRepetida, reservaInexistente } from './errores-compra.js';
import { MapaService, segundosHasta } from './mapa.service.js';

const SIN_ELEGIR: EleccionCompra = {
  productos: [],
  combos: [],
  usar_puntos: false,
  puntos_a_mano: null,
  usar_credito: false,
};

// La reserva: desde que se eligen las butacas hasta que se paga (pagos.service.ts).
// Orden de bloqueo, el mismo que en funciones/bloqueos.ts: función -> compras (por id) -> usuario
@Injectable()
export class ReservasService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly calculos: CalculoService,
    private readonly mapa: MapaService,
  ) {}

  // Cuánto saldría, sin reservar nada: lo usa el paso de elegir butacas
  async calcular(
    funcionId: string,
    butacas: string[],
    eleccion: EleccionCompra | undefined,
    sesion: UsuarioSesion | null,
  ): Promise<CalculoCompra> {
    const { manager } = this.dataSource;
    const funcion = await manager.findOne(FuncionEntidad, {
      where: { id: funcionId },
      relations: { pelicula: true, sala: true },
    });
    exigirEnVenta(funcion);
    const usuario = await cuentaDe(manager, sesion?.id);
    const elegido = { funcion, butacas: ordenarButacas(butacas), eleccion: eleccion ?? SIN_ELEGIR, usuario };
    return (await this.calculos.calcular(manager, elegido)).calculo;
  }

  async ver(id: string, sesion: UsuarioSesion | null): Promise<Reserva> {
    const { manager } = this.dataSource;
    const compra = await this.propia(manager, id, sesion);
    return this.aReserva(manager, compra);
  }

  async crear(funcionId: string, pedidas: string[], sesion: UsuarioSesion | null): Promise<Reserva> {
    const butacas = ordenarButacas(pedidas);
    return this.conButacas(funcionId, butacas, async (manager) => {
      const funcion = await bloquearFuncion(manager, funcionId);
      const usuario = await cuentaDe(manager, sesion?.id);
      exigirEdad(funcion, usuario);
      const liberadas = await this.liberarVencidas(manager, funcion.id, butacas);

      const { calculo } = await this.calculos.calcular(manager, { funcion, butacas, eleccion: SIN_ELEGIR, usuario });
      const compra = await manager.save(
        manager.create(Compra, {
          funcionId: funcion.id,
          ...deLaCuenta(usuario),
          codigo: generarCodigo(), // no se muestra hasta que se pague
          expiraAt: await this.vencimiento(manager),
          eleccion: SIN_ELEGIR,
          ...totales(calculo),
        }),
      );
      await this.tomar(manager, compra, butacas);
      return { compra, cambios: [...liberadas, ...tomadas(butacas, compra)] };
    });
  }

  // Cambia las butacas y conserva todo lo demás. Con las mismas butacas y la reserva vencida, la vuelve a tomar: por eso vencer
  // no pierde nada. Con las mismas y todavía vigente no hace nada, para que no sirva para estirar el tiempo.
  async cambiarButacas(id: string, pedidas: string[], sesion: UsuarioSesion | null): Promise<Reserva> {
    const butacas = ordenarButacas(pedidas);
    const { funcionId } = await this.propia(this.dataSource.manager, id, sesion);
    return this.conButacas(
      funcionId,
      butacas,
      async (manager) => {
        const funcion = await bloquearFuncion(manager, funcionId);
        const liberadas = await this.liberarVencidas(manager, funcionId, butacas, id);
        const compra = await this.propia(manager, id, sesion); // recién ahora, ya bloqueada, se le puede creer
        exigirPendiente(compra);
        const antes = await manager.findBy(CompraButaca, { compraId: id });
        const iguales = ordenarButacas(antes.map((b) => b.butacaCodigo)).join() === butacas.join();
        if (iguales && compra.expiraAt > new Date()) return { compra, cambios: liberadas };

        const usuario = await cuentaDe(manager, compra.usuarioId);
        exigirEdad(funcion, usuario);
        const { calculo, eleccion } = await this.calculos.calcular(manager, {
          funcion,
          butacas,
          eleccion: compra.eleccion,
          usuario,
        });
        await manager.delete(CompraButaca, { compraId: id });
        await manager.save(
          Object.assign(compra, { expiraAt: await this.vencimiento(manager), eleccion, ...totales(calculo) }),
        );
        await this.tomar(manager, compra, butacas);

        const soltadas = antes.filter((b) => b.estado === 'reservada' && !butacas.includes(b.butacaCodigo));
        return { compra, cambios: [...liberadas, ...libres(soltadas), ...tomadas(butacas, compra)] };
      },
      id,
    );
  }

  // Guarda todo lo elegido. No cambia el vencimiento, y se puede aunque haya vencido: lo elegido sigue ahí al volver a reservar
  async elegir(id: string, eleccion: EleccionCompra, sesion: UsuarioSesion | null): Promise<Reserva> {
    return this.dataSource.transaction(async (manager) => {
      const compra = await this.propia(manager, id, sesion, true);
      exigirPendiente(compra);
      const cuenta = await this.recalcular(manager, compra, eleccion);
      return this.aReserva(manager, compra, cuenta);
    });
  }

  // Quien empezó sin cuenta inició sesión: la reserva pasa a su nombre, con todo lo elegido
  async vincular(id: string, sesion: UsuarioSesion): Promise<Reserva> {
    return this.dataSource.transaction(async (manager) => {
      const compra = await this.propia(manager, id, sesion, true);
      exigirPendiente(compra);
      const usuario = (await cuentaDe(manager, sesion.id))!;
      exigirEdad(await funcionDe(manager, compra.funcionId), usuario);
      Object.assign(compra, deLaCuenta(usuario));
      const cuenta = await this.recalcular(manager, compra, compra.eleccion);
      return this.aReserva(manager, compra, cuenta);
    });
  }

  // Quien abandona suelta las butacas enseguida. La fila se borra: no hubo compra, no hay nada que recordar
  async soltar(id: string, sesion: UsuarioSesion | null): Promise<void> {
    const { funcionId, butacas } = await this.dataSource.transaction(async (manager) => {
      const compra = await this.propia(manager, id, sesion, true);
      exigirPendiente(compra);
      const butacas = await manager.findBy(CompraButaca, { compraId: id, estado: 'reservada' });
      await manager.delete(Compra, id); // sus butacas se borran solas (on delete cascade)
      return { funcionId: compra.funcionId, butacas };
    });
    this.mapa.avisar(funcionId, libres(butacas));
  }

  // ---------------------------------------------------------------- piezas

  // La reserva, si quien la pide puede verla: con cuenta, solo su dueño; sin cuenta, quien tenga el id
  private async propia(manager: EntityManager, id: string, sesion: UsuarioSesion | null, bloquear = false): Promise<Compra> {
    const compra = await manager.findOne(Compra, {
      where: { id },
      ...(bloquear && { lock: { mode: 'pessimistic_write' as const } }),
    });
    if (!compra || (compra.usuarioId !== null && compra.usuarioId !== sesion?.id)) throw reservaInexistente();
    return compra;
  }

  // Una transacción que toma butacas, y el aviso al mapa cuando terminó bien
  private async conButacas(
    funcionId: string,
    butacas: string[],
    tarea: (manager: EntityManager) => Promise<{ compra: Compra; cambios: CambioButaca[] }>,
    propia?: string,
  ): Promise<Reserva> {
    try {
      const { compra, cambios } = await this.dataSource.transaction(tarea);
      this.mapa.avisar(funcionId, cambios);
      return await this.aReserva(this.dataSource.manager, compra);
    } catch (e) {
      if (!esButacaRepetida(e)) throw e;
      // Otra persona la tomó en el mismo instante: se mira de nuevo cuáles son, para decirlo
      throw butacasOcupadas(await ocupadasEntre(this.dataSource.manager, funcionId, butacas, propia));
    }
  }

  // Vencimiento "perezoso": nadie libera las reservas a su hora, las libera quien quiere esas butacas. Así funciona aunque el
  // servidor haya estado dormido. Bloquea en una sola consulta las compras que las tienen y la propia (si hay), por id.
  private async liberarVencidas(
    manager: EntityManager,
    funcionId: string,
    butacas: string[],
    propia?: string,
  ): Promise<CambioButaca[]> {
    const { max_butacas_por_compra: maximo } = await leerReglas(manager);
    if (butacas.length > maximo) {
      throw new BadRequestException({ mensaje: `Podés comprar hasta ${maximo} butacas por compra`, campo: 'butacas' });
    }

    const ahora = new Date();
    // Si una de estas compras se estaba pagando, el bloqueo espera a que termine y Postgres vuelve a mirar la condición: una que
    // acaba de pagarse ya no es 'pendiente' y no aparece
    const bloqueadas = await manager
      .createQueryBuilder(Compra, 'c')
      .where(
        `c.funcionId = :funcionId and c.estado = 'pendiente' and c.expiraAt <= :ahora and exists (
          select 1 from compra_butacas cb where cb.compra_id = c.id and cb.estado = 'reservada' and cb.butaca_codigo in (:...butacas))`,
        { funcionId, ahora, butacas },
      )
      .orWhere('c.id = :propia', { propia: propia ?? null })
      .orderBy('c.id')
      .setLock('pessimistic_write')
      .getMany();

    const vencidas = bloqueadas.filter((c) => c.id !== propia).map((c) => c.id);
    const soltadas = vencidas.length
      ? await manager.findBy(CompraButaca, { compraId: In(vencidas), estado: 'reservada' })
      : [];
    if (vencidas.length > 0) {
      await manager.update(CompraButaca, { compraId: In(vencidas), estado: 'reservada' }, { estado: 'liberada' });
    }

    const ocupadas = await ocupadasEntre(manager, funcionId, butacas, propia);
    if (ocupadas.length > 0) throw butacasOcupadas(ocupadas);
    return libres(soltadas);
  }

  // Todas en un solo INSERT y ordenadas: dos personas que quieren las mismas las toman en el mismo orden y no se traban. Si la otra
  // ganó, el índice único rechaza el INSERT.
  private async tomar(manager: EntityManager, compra: Compra, butacas: string[]): Promise<void> {
    await manager.insert(
      CompraButaca,
      [...butacas]
        .sort()
        .map((butacaCodigo) => ({ compraId: compra.id, funcionId: compra.funcionId, butacaCodigo, precio: 0 })),
    ); // el precio de cada una se escribe al pagar
  }

  private async vencimiento(manager: EntityManager): Promise<Date> {
    const { minutos_reserva } = await leerReglas(manager);
    return new Date(Date.now() + minutos_reserva * 60_000);
  }

  private async recalcular(manager: EntityManager, compra: Compra, eleccion: EleccionCompra): Promise<CuentaCompra> {
    const cuenta = await this.calculos.calcular(manager, {
      funcion: await funcionDe(manager, compra.funcionId),
      butacas: await butacasDe(manager, compra.id),
      eleccion,
      usuario: await cuentaDe(manager, compra.usuarioId),
    });
    await manager.save(Object.assign(compra, { eleccion: cuenta.eleccion, ...totales(cuenta.calculo) }));
    return cuenta;
  }

  private async aReserva(manager: EntityManager, compra: Compra, cuenta?: CuentaCompra): Promise<Reserva> {
    const butacas = await butacasDe(manager, compra.id);
    const pendiente = compra.estado === 'pendiente';
    const segundos = pendiente ? segundosHasta(compra.expiraAt) : 0;
    const comun = { id: compra.id, funcion_id: compra.funcionId, butacas, con_cuenta: compra.usuarioId !== null };

    if (!pendiente) {
      const [pagada] = compra.pagadaAt ? await buscarCompras(manager, { id: compra.id }) : [];
      const estado = compra.estado === 'pagada' ? 'pagada' : 'cancelada';
      return {
        ...comun,
        estado,
        segundos,
        eleccion: compra.eleccion,
        calculo: null,
        compra: pagada ? aCompraDetalle(pagada) : null,
      };
    }

    // Se calcula con los precios de ahora, no con los de cuando se reservó
    cuenta ??= await this.calculos.calcular(manager, {
      funcion: await funcionDe(manager, compra.funcionId),
      butacas,
      eleccion: compra.eleccion,
      usuario: await cuentaDe(manager, compra.usuarioId),
    });
    const estado = segundos > 0 ? 'vigente' : 'vencida';
    return { ...comun, estado, segundos, eleccion: cuenta.eleccion, calculo: cuenta.calculo, compra: null };
  }
}

// ---------------------------------------------------------------- las usa también el pago

// FOR SHARE: muchas personas compran a la vez para la misma función sin esperarse, pero el admin no la puede cancelar ni mover
// hasta que terminen (y si la estaba cancelando, acá se lo espera)
export async function bloquearFuncion(manager: EntityManager, id: string, exigirVenta = true): Promise<FuncionEntidad> {
  await manager.findOne(FuncionEntidad, { where: { id }, lock: { mode: 'pessimistic_read' } });
  const funcion = await manager.findOne(FuncionEntidad, { where: { id }, relations: { pelicula: true, sala: true } });
  if (exigirVenta) exigirEnVenta(funcion);
  return funcion!;
}

// "asserts": si no lanza un error, TypeScript sabe que después de llamarla la función existe
function exigirEnVenta(funcion: FuncionEntidad | null): asserts funcion is FuncionEntidad {
  if (!funcion?.activa || !funcion.pelicula.activa) {
    throw new NotFoundException({ mensaje: 'La función no existe o fue cancelada' });
  }
  if (funcion.inicio <= new Date()) throw new ConflictException({ mensaje: 'La función ya comenzó' });
}

// Con cuenta se conoce la edad. Sin cuenta se pide una declaración, recién al pagar.
export function exigirEdad({ pelicula }: FuncionEntidad, usuario: Usuario | null): void {
  if (usuario && edad(usuario.fechaNacimiento) < pelicula.restriccionEdad) throw edadInsuficiente(pelicula.restriccionEdad);
}

function exigirPendiente(compra: Compra): void {
  if (compra.estado === 'pagada') throw new ConflictException({ mensaje: 'Esta compra ya está pagada' });
  if (compra.estado !== 'pendiente')
    throw new ConflictException({ mensaje: 'La función fue cancelada: esta compra ya no se puede seguir' });
}

export async function butacasDe(manager: EntityManager, compraId: string): Promise<string[]> {
  return ordenarButacas((await manager.findBy(CompraButaca, { compraId })).map((b) => b.butacaCodigo));
}

// Las columnas de importes, a partir del cálculo. En la reserva son provisorias: las ve el admin en el mapa
export function totales(c: CalculoCompra) {
  const candyConPuntos = c.productos.reduce((suma, p) => suma + p.con_puntos * p.precio, 0);
  return {
    precioEntrada: c.precio_entrada,
    subtotal: redondear(c.total + c.descuento_2x1 + c.descuento_cupon),
    descuento2x1: c.descuento_2x1,
    descuento: c.descuento_cupon,
    total: c.total,
    tieneCandy: c.productos.length + c.combos.length > 0,
    candySubtotal: redondear(c.candy - candyConPuntos), // solo lo que se paga en dinero
    puntosUsados: c.puntos_usados,
    creditoUsado: c.credito_usado,
  };
}

const redondear = (importe: number) => Math.round(importe * 100) / 100;

const cuentaDe = async (manager: EntityManager, id: string | null | undefined): Promise<Usuario | null> =>
  id ? manager.findOneByOrFail(Usuario, { id }) : null;

const funcionDe = (manager: EntityManager, id: string): Promise<FuncionEntidad> =>
  manager.findOneOrFail(FuncionEntidad, { where: { id }, relations: { pelicula: true, sala: true } });

const deLaCuenta = (usuario: Usuario | null) => ({
  usuarioId: usuario?.id ?? null,
  email: usuario?.email ?? null,
  nombre: usuario && `${usuario.nombre} ${usuario.apellido}`.slice(0, 200),
});

async function ocupadasEntre(
  manager: EntityManager,
  funcionId: string,
  butacas: string[],
  propia?: string,
): Promise<string[]> {
  const filas = await manager.findBy(CompraButaca, {
    funcionId,
    butacaCodigo: In(butacas),
    estado: In(['reservada', 'vendida']),
    ...(propia && { compraId: Not(propia) }),
  });
  return ordenarButacas(filas.map((b) => b.butacaCodigo));
}

const libres = (butacas: CompraButaca[]): CambioButaca[] =>
  butacas.map((b) => ({ codigo: b.butacaCodigo, estado: 'libre', segundos: null }));

const tomadas = (butacas: string[], compra: Compra): CambioButaca[] =>
  butacas.map((codigo) => ({ codigo, estado: 'reservada', segundos: segundosHasta(compra.expiraAt) }));
