import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import type { CompraDetalle } from '@picture-house/compartido';
import { DataSource, In, IsNull, Not } from 'typeorm';
import { leerReglas } from '../reglas-venta/leer-reglas.js';
import { CancelacionesService } from './cancelaciones.service.js';
import { normalizarCodigo } from './codigo-compra.js';
import { Compra } from './compra.entity.js';
import { aCompraDetalle, buscarCompras } from './compra.json.js';
import { MapaService } from './mapa.service.js';
import { bloquearFuncion, butacasDe } from './reservas.service.js';

// Las que se pagaron alguna vez, aunque después se hayan cancelado
const PAGADAS = { pagadaAt: Not(IsNull()), estado: In(['pagada', 'cancelada']) };

// Las compras ya hechas
@Injectable()
export class ComprasService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly cancelaciones: CancelacionesService,
    private readonly mapa: MapaService,
  ) {}

  // De la más nueva a la más vieja. El usuarioId sale de la sesión: no hay una ruta que acepte el de otro
  async mias(usuarioId: string): Promise<CompraDetalle[]> {
    return (await buscarCompras(this.dataSource.manager, { usuarioId, ...PAGADAS })).map(aCompraDetalle);
  }

  // Quien compró sin cuenta recupera su entrada con las dos cosas. Si no coinciden, el error no dice cuál está mal
  async buscar(codigo: string, email: string): Promise<CompraDetalle> {
    const [compra] = await buscarCompras(this.dataSource.manager, { codigo: normalizarCodigo(codigo), email, ...PAGADAS });
    if (!compra) throw new NotFoundException({ mensaje: 'No encontramos una entrada con esos datos' });
    return aCompraDetalle(compra);
  }

  // El total vuelve como crédito y los puntos canjeados, como puntos (cancelaciones.service.ts)
  async cancelar(id: string, usuarioId: string): Promise<CompraDetalle> {
    const { funcionId, butacas } = await this.dataSource.transaction(async (manager) => {
      const previa = await manager.findOneBy(Compra, { id, usuarioId });
      if (!previa) throw new NotFoundException({ mensaje: 'La compra no existe' });
      const funcion = await bloquearFuncion(manager, previa.funcionId, false);
      // Dos clics a la vez: el segundo espera acá y la encuentra ya cancelada
      const compra = await manager.findOneOrFail(Compra, { where: { id }, lock: { mode: 'pessimistic_write' } });

      if (compra.estado !== 'pagada') throw new ConflictException({ mensaje: 'Solo se pueden cancelar compras pagadas' });
      if (compra.entradaValidadaAt || compra.candyEntregadoAt) {
        throw new ConflictException({ mensaje: 'La entrada o el candy ya fueron utilizados: no se puede cancelar' });
      }
      const { horas_cancelacion: horas } = await leerReglas(manager);
      if (funcion.inicio.getTime() - horas * 3_600_000 <= Date.now()) {
        throw new ConflictException({ mensaje: `Solo podés cancelar hasta ${horas} horas antes de la función` });
      }

      const butacas = await butacasDe(manager, id);
      await this.cancelaciones.compensar(manager, compra, funcion, 'cliente');
      return { funcionId: funcion.id, butacas };
    });

    this.mapa.avisar(
      funcionId,
      butacas.map((codigo) => ({ codigo, estado: 'libre', segundos: null })),
    );
    const [cancelada] = await buscarCompras(this.dataSource.manager, { id });
    return aCompraDetalle(cancelada);
  }
}
