import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import type { Sala, SalaConFunciones } from '@picture-house/compartido';
import { DataSource, EntityManager, MoreThan, Repository } from 'typeorm';
import { FuncionEntidad } from '../funciones/funcion.entity.js';
import { Actor, FotoLog, LogService } from '../log/log.service.js';
import { SalaDto } from './dto/sala.dto.js';
import { SalaEntidad } from './sala.entity.js';

@Injectable()
export class SalasService {
  constructor(
    @InjectRepository(SalaEntidad) private readonly salas: Repository<SalaEntidad>,
    private readonly dataSource: DataSource,
    private readonly log: LogService,
  ) {}

  async activas(): Promise<Sala[]> {
    return (await this.salas.find({ where: { activa: true }, order: { numero: 'ASC' } })).map(aSala);
  }

  // Todas, con cuántas funciones tiene cada una. Las cuentas las hace la base: no se traen las funciones.
  async conFunciones(): Promise<SalaConFunciones[]> {
    const salas = await this.salas.find({ order: { numero: 'ASC' } });
    const cuentas = await this.dataSource.query<{ sala_id: string; funciones: number; proximas: number }[]>(
      `select sala_id, count(*)::int as funciones,
              count(*) filter (where activa and inicio > now())::int as proximas
         from funciones group by sala_id`,
    );
    const porSala = new Map(cuentas.map((c) => [c.sala_id, c]));
    return salas.map((s) => ({
      ...aSala(s),
      funciones: porSala.get(s.id)?.funciones ?? 0,
      proximas: porSala.get(s.id)?.proximas ?? 0,
    }));
  }

  // El número repetido lo rechaza la base (salas_numero_unico) y el filtro de errores lo traduce
  crear(dto: SalaDto, actor: Actor): Promise<Sala> {
    return this.dataSource.transaction(async (manager) => {
      const sala = await manager.save(manager.create(SalaEntidad, dto));
      await this.registrar(manager, actor, sala, null, foto(sala));
      return aSala(sala);
    });
  }

  modificar(id: string, dto: SalaDto, actor: Actor): Promise<Sala> {
    return this.dataSource.transaction(async (manager) => {
      const sala = await this.bloquear(manager, id);
      const antes = foto(sala);

      // Cambiar el formato dejaría funciones ya programadas en una sala de otro tipo
      const futuras = { salaId: id, activa: true, inicio: MoreThan(new Date()) };
      if (dto.formato !== sala.formato && (await manager.existsBy(FuncionEntidad, futuras))) {
        throw new ConflictException({
          mensaje: 'No se puede cambiar el formato: la sala tiene funciones futuras activas.',
          campo: 'formato',
        });
      }

      const { numero, nombre, formato, activa } = dto;
      const guardada = await manager.save(Object.assign(sala, { numero, nombre, formato, activa }));
      await this.registrar(manager, actor, guardada, antes, foto(guardada));
      return aSala(guardada);
    });
  }

  // Solo si nunca tuvo funciones: si tuvo, la base la rechaza (funciones_sala_id_fkey) y hay que desactivarla
  eliminar(id: string, actor: Actor): Promise<void> {
    return this.dataSource.transaction(async (manager) => {
      const sala = await this.bloquear(manager, id);
      await manager.delete(SalaEntidad, id);
      await this.registrar(manager, actor, sala, foto(sala), null);
    });
  }

  private async bloquear(manager: EntityManager, id: string): Promise<SalaEntidad> {
    const sala = await manager.getRepository(SalaEntidad).findOne({ where: { id }, lock: { mode: 'pessimistic_write' } });
    if (!sala) throw new NotFoundException({ mensaje: 'La sala no existe' });
    return sala;
  }

  private registrar(
    manager: EntityManager,
    actor: Actor,
    { id, nombre }: Pick<SalaEntidad, 'id' | 'nombre'>,
    antes: FotoLog | null,
    despues: FotoLog | null,
  ) {
    return this.log.registrarCambio(
      { actor, entidad: 'sala', entidadId: id, nombre: `la sala "${nombre}"`, antes, despues },
      manager,
    );
  }
}

function aSala({ id, numero, nombre, formato, activa, createdAt }: SalaEntidad): Sala {
  return { id, numero, nombre, formato, activa, created_at: createdAt.toISOString() };
}

function foto({ numero, nombre, formato, activa }: SalaEntidad): FotoLog {
  return { numero, nombre, formato, activa };
}
