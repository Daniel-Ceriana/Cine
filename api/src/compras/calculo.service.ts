import { createHash } from 'node:crypto';
import { BadRequestException, ConflictException, Injectable } from '@nestjs/common';
import type { CalculoCompra, CuponAplicable, EleccionCompra } from '@picture-house/compartido';
import { EntityManager, In } from 'typeorm';
import { CuponesService } from '../beneficios/cupones.service.js';
import { Promocion2x1Entidad } from '../beneficios/promocion-2x1.entity.js';
import { RecompensaEntidad } from '../beneficios/recompensa.entity.js';
import { ComboEntidad } from '../candy/combo.entity.js';
import { sePuedeVender } from '../candy/combos.service.js';
import { ProductoEntidad } from '../candy/producto.entity.js';
import { FuncionEntidad } from '../funciones/funcion.entity.js';
import { calcularDesglose, DatosCompra, Desglose, PagoConPuntos } from '../precios/desglose.js';
import { tiene2x1 } from '../precios/dos-por-uno.js';
import { precioVigente } from '../precios/precio-vigente.js';
import { mejorUsoDePuntos } from '../precios/uso-de-puntos.js';
import { leerReglas } from '../reglas-venta/leer-reglas.js';
import { ButacaEntidad } from '../salas/butaca.entity.js';
import { Usuario } from '../usuarios/usuario.entity.js';

export interface DatosCuenta {
  funcion: FuncionEntidad; // con su película
  butacas: string[];
  eleccion: EleccionCompra;
  usuario: Usuario | null; // null = sin cuenta
}

// El cálculo y todo lo que hizo falta para llegar a él: el pago lo usa para escribir los renglones de la compra
export interface CuentaCompra {
  calculo: CalculoCompra;
  desglose: Desglose;
  eleccion: EleccionCompra; // sin lo que ya no se puede comprar
  butacas: { codigo: string; vip: boolean }[];
  productos: { producto: ProductoEntidad; cantidad: number }[];
  combos: { combo: ComboEntidad; cantidad: number }[];
  cupon: CuponAplicable | null;
}

// Junta los datos de la base (precios, promociones, saldos) y se los da a las funciones puras de precios/, que hacen la cuenta.
// Es el ÚNICO lugar donde se decide cuánto sale una compra: lo usan la vista previa, la reserva y el pago.
@Injectable()
export class CalculoService {
  constructor(private readonly cupones: CuponesService) {}

  // Recibe el manager para que el pago calcule adentro de su transacción, con la cuenta ya bloqueada
  async calcular(
    manager: EntityManager,
    { funcion, butacas: codigos, eleccion, usuario }: DatosCuenta,
  ): Promise<CuentaCompra> {
    const precioEntrada = precioVigente(funcion);
    if (precioEntrada === null) {
      throw new ConflictException({ mensaje: 'La venta de entradas para esta función todavía no está abierta' });
    }
    const avisos: string[] = [];
    const reglas = await leerReglas(manager);
    const butacas = await buscarButacas(manager, codigos);
    const productos = await this.productos(manager, eleccion, reglas.max_unidades_candy, avisos);
    const combos = await this.combos(manager, eleccion, reglas.max_unidades_candy, avisos);
    const dias = await manager.findBy(Promocion2x1Entidad, { activa: true });
    const canje = await manager.findOneBy(RecompensaEntidad, { tipo: 'entrada', activa: true });
    const cupon = usuario ? await this.cupones.paraCuenta(usuario.id, manager) : null;

    const datos: DatosCompra = {
      butacas: butacas.length,
      butacasVip: butacas.filter((b) => b.vip).length,
      precioEntrada,
      recargoVip: reglas.recargo_vip,
      productos: productos.map(({ producto: p, cantidad }) => ({
        id: p.id,
        cantidad,
        precio: p.precio,
        costoPuntos: p.costoPuntos,
      })),
      combos: combos.map(({ combo, cantidad }) => ({ cantidad, precio: combo.precio })),
      hay2x1: tiene2x1(
        funcion.inicio,
        dias.map((d) => d.diaSemana),
      ),
      conCuenta: usuario !== null,
      cupon,
      costoEntradaPuntos: canje?.costoPuntos ?? null,
      conPuntos: { entradas: 0, productos: {} },
      credito: usuario && eleccion.usar_credito ? usuario.credito : 0,
    };

    // Qué pasaría con "Usar mis puntos": se calcula siempre, para poder ofrecerlo
    const mejorUso = usuario ? mejorUsoDePuntos(datos, usuario.puntos) : null;
    const conMejorUso = mejorUso && calcularDesglose({ ...datos, conPuntos: mejorUso });
    let desglose = eleccion.usar_puntos && conMejorUso ? conMejorUso : calcularDesglose(datos);
    let aMano = usuario && eleccion.usar_puntos ? eleccion.puntos_a_mano : null;
    if (aMano) {
      const elegido = calcularDesglose({ ...datos, conPuntos: aPago(aMano) });
      if (elegido.puntosUsados <= usuario!.puntos) {
        desglose = elegido;
      } else {
        aMano = null; // gastó puntos en otra compra, o subió el costo
        avisos.push('No te alcanzan los puntos para lo que habías elegido: buscamos la mejor combinación.');
      }
    }

    const cuenta = {
      productos: productos.map(({ producto: p, cantidad }) => ({
        producto_id: p.id,
        nombre: p.nombre,
        cantidad,
        precio: p.precio,
        costo_puntos: p.costoPuntos,
        con_puntos: desglose.conPuntos.productos[p.id] ?? 0,
      })),
      combos: combos.map(({ combo: c, cantidad }) => ({ combo_id: c.id, nombre: c.nombre, cantidad, precio: c.precio })),
      precio_entrada: precioEntrada,
      costo_entrada_puntos: datos.costoEntradaPuntos,
      butacas_vip: datos.butacasVip,
      entradas: desglose.entradas,
      recargo_vip: desglose.recargoVip,
      candy: desglose.candy,
      hay_2x1: datos.hay2x1,
      beneficio: desglose.beneficio,
      descartado: desglose.descartado,
      entradas_gratis: desglose.entradasGratis,
      descuento_2x1: desglose.descuento2x1,
      valor_compra: desglose.valorCompra,
      entradas_con_puntos: desglose.conPuntos.entradas,
      puntos_usados: desglose.puntosUsados,
      cubierto_con_puntos: desglose.cubiertoConPuntos,
      cupon,
      descuento_cupon: desglose.descuentoCupon,
      total: desglose.total,
      credito_usado: desglose.creditoUsado,
      a_pagar: desglose.aPagar,
      puntos_ganados: desglose.puntosGanados,
    };
    const calculo: CalculoCompra = {
      ...cuenta,
      saldo: usuario && { puntos: usuario.puntos, credito: usuario.credito },
      sugerencia_puntos:
        conMejorUso && conMejorUso.puntosUsados > 0
          ? {
              puntos: conMejorUso.puntosUsados,
              entradas: conMejorUso.conPuntos.entradas,
              productos: Object.entries(conMejorUso.conPuntos.productos).map(([producto_id, cantidad]) => ({
                producto_id,
                cantidad,
              })),
            }
          : null,
      avisos,
      huella: createHash('sha256')
        .update(JSON.stringify([codigos, cuenta]))
        .digest('hex')
        .slice(0, 32),
    };

    return {
      calculo,
      desglose,
      butacas,
      productos,
      combos,
      cupon,
      eleccion: {
        productos: productos.map(({ producto, cantidad }) => ({ producto_id: producto.id, cantidad })),
        combos: combos.map(({ combo, cantidad }) => ({ combo_id: combo.id, cantidad })),
        usar_puntos: eleccion.usar_puntos,
        puntos_a_mano: aMano,
        usar_credito: eleccion.usar_credito,
      },
    };
  }

  // Lo que se dejó de vender mientras tanto se saca de la compra y se avisa: es mejor que frenarla con un error
  private async productos(manager: EntityManager, { productos }: EleccionCompra, maximo: number, avisos: string[]) {
    const encontrados = await manager.find(ProductoEntidad, {
      where: { id: In(productos.map((p) => p.producto_id)) },
      relations: { categoria: true },
    });
    return productos.flatMap(({ producto_id, cantidad }) => {
      const producto = encontrados.find((p) => p.id === producto_id);
      if (!producto?.activo || !producto.categoria.activa) {
        avisos.push(`${producto?.nombre ?? 'Un producto'} ya no está a la venta: lo sacamos de tu compra.`);
        return [];
      }
      return [{ producto, cantidad: conTope(producto.nombre, cantidad, maximo, avisos) }];
    });
  }

  private async combos(manager: EntityManager, { combos }: EleccionCompra, maximo: number, avisos: string[]) {
    const encontrados = await manager.find(ComboEntidad, {
      where: { id: In(combos.map((c) => c.combo_id)) },
      relations: { items: { producto: { categoria: true } } },
    });
    return combos.flatMap(({ combo_id, cantidad }) => {
      const combo = encontrados.find((c) => c.id === combo_id);
      if (!combo || !sePuedeVender(combo)) {
        avisos.push(`${combo?.nombre ?? 'Un combo'} ya no está a la venta: lo sacamos de tu compra.`);
        return [];
      }
      return [{ combo, cantidad: conTope(combo.nombre, cantidad, maximo, avisos) }];
    });
  }
}

function conTope(nombre: string, cantidad: number, maximo: number, avisos: string[]): number {
  if (cantidad <= maximo) return cantidad;
  avisos.push(`Se pueden comprar hasta ${maximo} unidades de ${nombre}.`);
  return maximo;
}

function aPago({ entradas, productos }: NonNullable<EleccionCompra['puntos_a_mano']>): PagoConPuntos {
  return { entradas, productos: Object.fromEntries(productos.map((p) => [p.producto_id, p.cantidad])) };
}

// En el mismo orden en que vienen los códigos
async function buscarButacas(manager: EntityManager, codigos: string[]): Promise<{ codigo: string; vip: boolean }[]> {
  const encontradas = await manager.findBy(ButacaEntidad, { codigo: In(codigos) });
  if (encontradas.length !== codigos.length) {
    throw new BadRequestException({ mensaje: 'Alguna de las butacas elegidas no existe', campo: 'butacas' });
  }
  return codigos.map((codigo) => ({ codigo, vip: encontradas.find((b) => b.codigo === codigo)!.tipo === 'vip' }));
}

// 'A2' antes que 'A10'
export const ordenarButacas = (codigos: string[]) =>
  [...codigos].sort((a, b) => a.localeCompare(b, 'es', { numeric: true }));
