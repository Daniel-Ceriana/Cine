import { BadRequestException, ConflictException, Injectable } from '@nestjs/common';
import type { CompraDetalle } from '@picture-house/compartido';
import { DataSource, EntityManager } from 'typeorm';
import type { UsuarioSesion } from '../auth/usuario-sesion.js';
import { Notificacion } from '../avisos/notificacion.entity.js';
import { partesAr } from '../comun/fechas-ar.js';
import { FuncionEntidad } from '../funciones/funcion.entity.js';
import { parteDelCandy, repartirButacas } from '../precios/reparto.js';
import { Usuario } from '../usuarios/usuario.entity.js';
import { CalculoService, CuentaCompra } from './calculo.service.js';
import { CompraButaca } from './compra-butaca.entity.js';
import { CompraCombo } from './compra-combo.entity.js';
import { CompraItemEntidad } from './compra-item.entity.js';
import { Compra } from './compra.entity.js';
import { aCompraDetalle, buscarCompras } from './compra.json.js';
import { PagarDto } from './dto/compras.dto.js';
import { calculoCambiado, reservaInexistente, reservaVencida } from './errores-compra.js';
import { MapaService } from './mapa.service.js';
import { CreditoMovimiento, PuntosMovimiento } from './movimientos.entity.js';
import { bloquearFuncion, butacasDe, exigirEdad, totales } from './reservas.service.js';

@Injectable()
export class PagosService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly calculos: CalculoService,
    private readonly mapa: MapaService,
  ) {}

  // Pago simulado. Todo pasa en UNA transacción: o queda la compra pagada, las butacas vendidas y los saldos al día, o nada.
  // Doble clic: el segundo pedido espera en el bloqueo, encuentra la compra ya pagada y devuelve la misma entrada.
  async pagar(id: string, dto: PagarDto, sesion: UsuarioSesion | null): Promise<CompraDetalle> {
    const vendidas = await this.dataSource.transaction(async (manager) => {
      const previa = await manager.findOneBy(Compra, { id });
      if (!previa) throw reservaInexistente();
      // Mismo orden de siempre: función -> compra -> usuario
      const funcion = await bloquearFuncion(manager, previa.funcionId, false);
      const compra = await manager.findOne(Compra, { where: { id }, lock: { mode: 'pessimistic_write' } });
      if (!compra || (compra.usuarioId !== null && compra.usuarioId !== sesion?.id)) throw reservaInexistente();
      if (compra.estado === 'pagada') return null;
      if (compra.estado !== 'pendiente') {
        throw new ConflictException({ mensaje: 'La función fue cancelada. No se te cobró nada.' });
      }
      if (compra.expiraAt <= new Date()) throw reservaVencida(); // la hora se mira después de esperar los bloqueos

      // Con la cuenta bloqueada, dos compras a la vez no pueden gastar los mismos puntos ni usar dos veces la primera compra
      const usuario = compra.usuarioId
        ? await manager.findOneOrFail(Usuario, { where: { id: compra.usuarioId }, lock: { mode: 'for_no_key_update' } })
        : null;
      exigirEdad(funcion, usuario);
      const comprador = usuario ? {} : datosDelVisitante(dto, funcion);

      const butacas = await butacasDe(manager, id);
      const cuenta = await this.calculos.calcular(manager, { funcion, butacas, eleccion: compra.eleccion, usuario });
      // Se cobra exactamente lo que la persona vio. Cualquier diferencia (un precio, el 2x1, el saldo) corta acá
      if (cuenta.calculo.huella !== dto.huella) throw calculoCambiado();

      await this.guardarRenglones(manager, compra, cuenta);
      const candySubtotal = totales(cuenta.calculo).candySubtotal;
      await manager.save(
        Object.assign(compra, {
          ...comprador,
          ...totales(cuenta.calculo),
          estado: 'pagada',
          pagadaAt: new Date(),
          eleccion: cuenta.eleccion,
          candyDescuento: parteDelCandy(candySubtotal, cuenta.desglose),
          ...(cuenta.calculo.beneficio === 'cupon' && {
            cuponId: cuenta.cupon!.id,
            cuponNombre: cuenta.cupon!.nombre,
            cuponPorcentaje: cuenta.cupon!.porcentaje,
          }),
        }),
      );
      if (usuario) await this.moverSaldos(manager, compra, funcion, usuario, cuenta);
      return { funcionId: compra.funcionId, butacas };
    });

    if (vendidas) {
      this.mapa.avisar(
        vendidas.funcionId,
        vendidas.butacas.map((codigo) => ({ codigo, estado: 'vendida', segundos: null })),
      );
    }
    const [pagada] = await buscarCompras(this.dataSource.manager, { id });
    return aCompraDetalle(pagada);
  }

  private async guardarRenglones(manager: EntityManager, { id: compraId }: Compra, cuenta: CuentaCompra): Promise<void> {
    const { precio_entrada, butacas_vip, recargo_vip } = cuenta.calculo;
    const recargo = butacas_vip > 0 ? recargo_vip / butacas_vip : 0; // el cálculo trae el total
    for (const b of repartirButacas(cuenta.butacas, precio_entrada, recargo, cuenta.desglose)) {
      await manager.update(
        CompraButaca,
        { compraId, butacaCodigo: b.codigo },
        { estado: 'vendida', precio: b.precio, conPuntos: b.conPuntos },
      );
    }

    const items = cuenta.productos.flatMap(({ producto: p, cantidad }) => {
      const conPuntos = cuenta.desglose.conPuntos.productos[p.id] ?? 0;
      const comun = { compraId, productoId: p.id, nombre: p.nombre };
      return [
        { ...comun, cantidad: cantidad - conPuntos, precioUnitario: p.precio, puntosUnitarios: 0 },
        { ...comun, cantidad: conPuntos, precioUnitario: 0, puntosUnitarios: p.costoPuntos ?? 0 },
      ].filter((i) => i.cantidad > 0);
    });
    // Los productos de cada combo también van, con precio 0: es la lista que usa el candy para entregar
    const deCombos = cuenta.combos.flatMap(({ combo, cantidad }) =>
      combo.items.map((i) => ({
        compraId,
        productoId: i.productoId,
        nombre: i.producto.nombre,
        comboNombre: combo.nombre,
        cantidad: i.cantidad * cantidad,
        precioUnitario: 0,
        puntosUnitarios: 0,
      })),
    );
    if (items.length + deCombos.length > 0) await manager.insert(CompraItemEntidad, [...items, ...deCombos]);
    if (cuenta.combos.length > 0) {
      await manager.insert(
        CompraCombo,
        cuenta.combos.map(({ combo: c, cantidad }) => ({
          compraId,
          comboId: c.id,
          nombre: c.nombre,
          cantidad,
          precioUnitario: c.precio,
        })),
      );
    }
  }

  // El saldo, el historial que lo explica y los avisos
  private async moverSaldos(
    manager: EntityManager,
    compra: Compra,
    funcion: FuncionEntidad,
    usuario: Usuario,
    { calculo: c, desglose }: CuentaCompra,
  ): Promise<void> {
    await manager.update(Usuario, usuario.id, {
      puntos: usuario.puntos - c.puntos_usados + c.puntos_ganados,
      credito: Math.round((usuario.credito - c.credito_usado) * 100) / 100,
    });

    const pelicula = funcion.pelicula.nombre;
    const base = { usuarioId: usuario.id, compraId: compra.id };
    if (c.puntos_usados > 0) {
      const productos = Object.values(desglose.conPuntos.productos).reduce((suma, n) => suma + n, 0);
      const que = [contar(desglose.conPuntos.entradas, 'entrada'), contar(productos, 'producto')]
        .filter(Boolean)
        .join(' y ');
      await manager.insert(PuntosMovimiento, {
        ...base,
        tipo: 'canje',
        puntos: -c.puntos_usados,
        descripcion: `Canje de ${que} para ${pelicula}`.slice(0, 200),
      });
      await manager.insert(Notificacion, {
        ...base,
        tipo: 'canje',
        titulo: 'Canje realizado',
        mensaje: `Canjeaste ${c.puntos_usados} puntos por ${que} para ${pelicula}.`,
      });
    }
    if (c.credito_usado > 0) {
      const descripcion = `Pago de la compra para ${pelicula}`.slice(0, 200);
      await manager.insert(CreditoMovimiento, { ...base, monto: -c.credito_usado, descripcion });
    }
    if (c.puntos_ganados > 0) {
      const descripcion = `Compra para ${pelicula}`.slice(0, 200);
      await manager.insert(PuntosMovimiento, { ...base, tipo: 'ganado', puntos: c.puntos_ganados, descripcion });
    }

    const { fecha, hora } = partesAr(funcion.inicio);
    await manager.insert(Notificacion, {
      ...base,
      tipo: 'compra',
      titulo: 'Compra confirmada',
      mensaje:
        `Tu entrada para ${pelicula} del ${fecha.slice(8)}/${fecha.slice(5, 7)} a las ${hora} está lista. Código: ${compra.codigo}` +
        (compra.tieneCandy ? '. Con el mismo código retirás tus productos en el candy.' : ''),
    });
  }
}

function datosDelVisitante({ nombre, email, mayor_declarado }: PagarDto, { pelicula }: FuncionEntidad) {
  if (!nombre) throw new BadRequestException({ mensaje: 'Falta tu nombre', campo: 'nombre' });
  if (!email)
    throw new BadRequestException({ mensaje: 'Falta tu email: con él y el código recuperás la entrada', campo: 'email' });
  if (pelicula.restriccionEdad > 0 && !mayor_declarado) {
    const mensaje = `Tenés que declarar que cumplís la edad mínima (+${pelicula.restriccionEdad}) para comprar esta entrada`;
    throw new BadRequestException({ mensaje, campo: 'mayor_declarado' });
  }
  return { nombre, email, mayorDeclarado: !!mayor_declarado };
}

const contar = (n: number, que: string) => (n === 0 ? '' : `${n} ${que}${n === 1 ? '' : 's'}`);
