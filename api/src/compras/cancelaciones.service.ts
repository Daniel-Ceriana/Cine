import { Injectable } from '@nestjs/common';
import type { ResumenCancelacion } from '@picture-house/compartido';
import { DataSource, EntityManager, In } from 'typeorm';
import { Notificacion } from '../avisos/notificacion.entity.js';
import type { UsuarioSesion } from '../auth/usuario-sesion.js';
import { emailPara } from '../comun/email-tapado.js';
import { partesAr } from '../comun/fechas-ar.js';
import { FuncionEntidad } from '../funciones/funcion.entity.js';
import { Actor, LogService } from '../log/log.service.js';
import { Usuario } from '../usuarios/usuario.entity.js';
import { CompraButaca } from './compra-butaca.entity.js';
import { Compra } from './compra.entity.js';
import { puntosGanados } from './compra.json.js';
import { CreditoMovimiento, PuntosMovimiento } from './movimientos.entity.js';

// Qué les pasa a las compras cuando se cancela. Lo usan la cancelación de funciones, la modificación de una serie (los días
// que se sacan) y la postergación de un estreno. También la cancelación que hace el cliente (compras.service.ts).
@Injectable()
export class CancelacionesService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly log: LogService,
  ) {}

  // Qué pasaría si se cancelan estas funciones: el admin lo ve antes de confirmar. No cambia nada.
  async resumen(funciones: FuncionEntidad[], actor: UsuarioSesion): Promise<ResumenCancelacion> {
    const pagadas = await this.dataSource.getRepository(Compra).find({
      where: { funcionId: In(funciones.map((f) => f.id)), estado: 'pagada' },
    });
    return resumir(funciones, pagadas, actor);
  }

  // Da de baja funciones que todavía no empezaron. Recibe el manager de una transacción ya abierta y las funciones ya
  // bloqueadas (bloquearFunciones): o se hace todo (compras, butacas, crédito, puntos, avisos y log) o nada.
  async cancelarFunciones(
    manager: EntityManager,
    funciones: FuncionEntidad[],
    actor: UsuarioSesion,
  ): Promise<ResumenCancelacion> {
    if (funciones.length === 0) return resumir([], [], actor);
    const ids = funciones.map((f) => f.id);

    // Ordenadas por usuario: si dos cancelaciones a la vez tienen clientes en común, los bloquean en el mismo orden
    const compras = await manager.getRepository(Compra).find({
      where: { funcionId: In(ids), estado: In(['pagada', 'pendiente']) },
      order: { usuarioId: 'ASC', id: 'ASC' },
      lock: { mode: 'pessimistic_write' },
    });
    const pagadas = compras.filter((c) => c.estado === 'pagada');
    const pendientes = compras.filter((c) => c.estado === 'pendiente');
    const porId = new Map(funciones.map((f) => [f.id, f]));

    for (const compra of pagadas) {
      await this.compensar(manager, compra, porId.get(compra.funcionId)!, 'cine');
    }
    // Quien estaba pagando pierde la reserva: no hay nada que devolverle
    if (pendientes.length > 0) {
      const deLaCompra = { compraId: In(pendientes.map((c) => c.id)), estado: 'reservada' as const };
      await manager.update(CompraButaca, deLaCompra, { estado: 'liberada' });
      await manager.update(Compra, { id: In(pendientes.map((c) => c.id)) }, { estado: 'cancelada' });
    }

    await manager.update(FuncionEntidad, { id: In(ids) }, { activa: false });
    await this.registrar(manager, funciones, actor);
    return resumir(funciones, pagadas, actor);
  }

  // Cancela UNA compra pagada y le devuelve lo que puso. La fila de la compra tiene que venir bloqueada.
  //  * Con cuenta: el total vuelve como crédito, se quitan los puntos que había ganado (sin dejar el saldo en negativo), se
  //    devuelven los que canjeó y se le avisa.
  //  * Sin cuenta: solo se liberan las butacas, porque no hay dónde acreditar.
  //  * El cupón de primera compra se recupera solo: para darlo se cuentan las compras pagadas, y esta deja de serlo.
  async compensar(manager: EntityManager, compra: Compra, funcion: FuncionEntidad, motivo: 'cliente' | 'cine') {
    await manager.update(CompraButaca, { compraId: compra.id, estado: 'vendida' }, { estado: 'liberada' });
    await manager.update(Compra, compra.id, { estado: 'cancelada', canceladaAt: new Date(), canceladaMotivo: motivo });
    if (!compra.usuarioId) return;

    const usuarioId = compra.usuarioId;
    const usuario = await manager.getRepository(Usuario).findOneOrFail({
      where: { id: usuarioId },
      lock: { mode: 'for_no_key_update' },
    });

    const aQuitar = Math.min(puntosGanados(compra), usuario.puntos);
    await manager.update(Usuario, usuarioId, {
      credito: usuario.credito + compra.total,
      puntos: usuario.puntos - aQuitar + compra.puntosUsados,
    });

    const nombre = funcion.pelicula.nombre;
    const porque = motivo === 'cine' ? 'Función cancelada' : 'Cancelación de la compra';
    const base = { usuarioId, compraId: compra.id };
    if (compra.total > 0) {
      await manager.insert(CreditoMovimiento, { ...base, monto: compra.total, descripcion: `${porque}: ${nombre}` });
    }
    if (aQuitar > 0) {
      await manager.insert(PuntosMovimiento, { ...base, tipo: 'ajuste', puntos: -aQuitar, descripcion: `${porque}: ${nombre}` });
    }
    if (compra.puntosUsados > 0) {
      const descripcion = `Devolución por ${porque.toLowerCase()}: ${nombre}`;
      await manager.insert(PuntosMovimiento, { ...base, tipo: 'devolucion', puntos: compra.puntosUsados, descripcion });
    }

    const { fecha, hora } = partesAr(funcion.inicio);
    const cuando = `${fecha.slice(8)}/${fecha.slice(5, 7)} a las ${hora}`;
    const partes = [
      motivo === 'cine'
        ? `El cine canceló la función de ${nombre} del ${cuando}.`
        : `Cancelaste tu compra para ${nombre} del ${cuando}.`,
    ];
    if (compra.total > 0) partes.push(`Se acreditaron $ ${compra.total.toLocaleString('es-AR')} de crédito en tu cuenta.`);
    if (compra.puntosUsados > 0) partes.push(`Se te devolvieron ${compra.puntosUsados} puntos.`);
    await manager.insert(Notificacion, {
      ...base,
      tipo: 'cancelacion',
      titulo: motivo === 'cine' ? 'Función cancelada' : 'Compra cancelada',
      mensaje: partes.join(' '),
    });
  }

  // Un renglón por película, con todas sus funciones adentro
  private async registrar(manager: EntityManager, funciones: FuncionEntidad[], actor: Actor): Promise<void> {
    for (const peliculaId of new Set(funciones.map((f) => f.peliculaId))) {
      const lista = funciones.filter((f) => f.peliculaId === peliculaId);
      await this.log.registrarFunciones(
        {
          actor,
          accion: 'cancelar',
          peliculaId,
          pelicula: lista[0].pelicula.nombre,
          items: lista.map((f) => ({
            inicio: f.inicio.toISOString(),
            cambios: { activa: { antes: true, despues: false } },
          })),
        },
        manager,
      );
    }
  }
}

const sumar = (compras: Compra[]) => Math.round(compras.reduce((suma, c) => suma + c.total, 0) * 100) / 100;

function resumir(funciones: FuncionEntidad[], pagadas: Compra[], actor: UsuarioSesion): ResumenCancelacion {
  const conCuenta = pagadas.filter((c) => c.usuarioId !== null);
  const anonimas = pagadas.filter((c) => c.usuarioId === null);
  const porId = new Map(funciones.map((f) => [f.id, f]));
  return {
    funciones: funciones.length,
    compras_con_cuenta: conCuenta.length,
    credito_total: sumar(conCuenta),
    compras_anonimas: anonimas.length,
    total_anonimas: sumar(anonimas),
    anonimas: anonimas
      .map(({ nombre, email, codigo, total, funcionId }) => {
        const funcion = porId.get(funcionId)!;
        // una compra pagada siempre tiene nombre y email
        return {
          nombre: nombre!,
          email: emailPara(actor, email!),
          codigo,
          total,
          pelicula: funcion.pelicula.nombre,
          inicio: funcion.inicio.toISOString(),
        };
      })
      .sort((a, b) => a.inicio.localeCompare(b.inicio) || a.nombre.localeCompare(b.nombre)),
  };
}
