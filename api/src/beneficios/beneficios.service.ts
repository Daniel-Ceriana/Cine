import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import type { MovimientoCredito, MovimientoPuntos, Promocion2x1, Recompensa } from '@picture-house/compartido';
import { DataSource, Repository } from 'typeorm';
import { CreditoMovimiento, PuntosMovimiento } from '../compras/movimientos.entity.js';
import { Actor, LogService } from '../log/log.service.js';
import { Promocion2x1Dto, RecompensaDto } from './dto/beneficios.dto.js';
import { Promocion2x1Entidad } from './promocion-2x1.entity.js';
import { RecompensaEntidad } from './recompensa.entity.js';

const DIAS = ['domingos', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábados'];

// El canje de puntos, los días de 2x1 y los historiales de una cuenta
@Injectable()
export class BeneficiosService {
  constructor(
    @InjectRepository(RecompensaEntidad)
    private readonly recompensas: Repository<RecompensaEntidad>,
    @InjectRepository(Promocion2x1Entidad)
    private readonly promociones: Repository<Promocion2x1Entidad>,
    @InjectRepository(PuntosMovimiento) private readonly puntos: Repository<PuntosMovimiento>,
    @InjectRepository(CreditoMovimiento) private readonly credito: Repository<CreditoMovimiento>,
    private readonly dataSource: DataSource,
    private readonly log: LogService,
  ) {}

  // ---------------------------------------------------------------- canje de puntos

  async listarRecompensas(soloActivas: boolean): Promise<Recompensa[]> {
    const where = soloActivas ? { activa: true } : {};
    return (await this.recompensas.find({ where, order: { tipo: 'ASC', nombre: 'ASC' } })).map(aRecompensa);
  }

  modificarRecompensa(id: string, { costo_puntos, activa }: RecompensaDto, actor: Actor): Promise<Recompensa> {
    return this.dataSource.transaction(async (manager) => {
      const recompensa = await manager.findOne(RecompensaEntidad, {
        where: { id },
        lock: { mode: 'pessimistic_write' },
      });
      if (!recompensa) throw new NotFoundException({ mensaje: 'Ese canje no existe' });
      const antes = { costo_puntos: recompensa.costoPuntos, activa: recompensa.activa };

      const guardada = await manager.save(Object.assign(recompensa, { costoPuntos: costo_puntos, activa }));
      await this.log.registrarCambio(
        {
          actor,
          entidad: 'recompensa',
          entidadId: id,
          nombre: `el canje "${guardada.nombre}"`,
          antes,
          despues: { costo_puntos, activa },
        },
        manager,
      );
      return aRecompensa(guardada);
    });
  }

  // ---------------------------------------------------------------- 2x1

  // Siempre los 7 días, de domingo (0) a sábado (6)
  async promociones2x1(): Promise<Promocion2x1[]> {
    const dias = await this.promociones.find({ order: { diaSemana: 'ASC' } });
    return dias.map((d) => ({ dia_semana: d.diaSemana, activa: d.activa }));
  }

  cambiarPromocion2x1(dia: number, { activa }: Promocion2x1Dto, actor: Actor): Promise<Promocion2x1> {
    if (dia < 0 || dia > 6) throw new NotFoundException({ mensaje: 'Ese día de la semana no existe' });
    return this.dataSource.transaction(async (manager) => {
      const promocion = await manager.findOneOrFail(Promocion2x1Entidad, {
        where: { diaSemana: dia },
        lock: { mode: 'pessimistic_write' },
      });
      await manager.update(Promocion2x1Entidad, dia, { activa });
      await this.log.registrarCambio(
        {
          actor,
          entidad: 'promocion',
          entidadId: String(dia),
          nombre: `el 2x1 de los ${DIAS[dia]}`,
          antes: { activa: promocion.activa },
          despues: { activa },
        },
        manager,
      );
      return { dia_semana: dia, activa };
    });
  }

  // ---------------------------------------------------------------- historiales

  // El usuarioId sale siempre de la sesión (lo pasa el controlador): no hay una ruta que acepte el id de otro
  async movimientosPuntos(usuarioId: string): Promise<MovimientoPuntos[]> {
    const movimientos = await this.puntos.find({
      where: { usuarioId },
      order: { createdAt: 'DESC', id: 'ASC' },
    });
    return movimientos.map(({ id, tipo, puntos, descripcion, compraId, createdAt }) => ({
      id,
      tipo,
      puntos,
      descripcion,
      compra_id: compraId,
      created_at: createdAt.toISOString(),
    }));
  }

  async movimientosCredito(usuarioId: string): Promise<MovimientoCredito[]> {
    const movimientos = await this.credito.find({
      where: { usuarioId },
      order: { createdAt: 'DESC', id: 'ASC' },
    });
    return movimientos.map(({ id, monto, descripcion, compraId, createdAt }) => ({
      id,
      monto,
      descripcion,
      compra_id: compraId,
      created_at: createdAt.toISOString(),
    }));
  }
}

function aRecompensa({ id, nombre, tipo, costoPuntos, activa, createdAt }: RecompensaEntidad): Recompensa {
  return {
    id,
    nombre,
    tipo,
    costo_puntos: costoPuntos,
    activa,
    created_at: createdAt.toISOString(),
  };
}
