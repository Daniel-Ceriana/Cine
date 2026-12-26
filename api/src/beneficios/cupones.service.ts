import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import type { Cupon, CuponAplicable } from '@picture-house/compartido';
import { DataSource, EntityManager, Repository } from 'typeorm';
import { edad } from '../comun/fechas-ar.js';
import { Compra } from '../compras/compra.entity.js';
import { Actor, FotoLog, LogService } from '../log/log.service.js';
import { mejorCupon } from '../precios/cupones.js';
import { Usuario } from '../usuarios/usuario.entity.js';
import { CuponEntidad } from './cupon.entity.js';
import { CuponDto } from './dto/cupon.dto.js';

@Injectable()
export class CuponesService {
  constructor(
    @InjectRepository(CuponEntidad) private readonly cupones: Repository<CuponEntidad>,
    private readonly dataSource: DataSource,
    private readonly log: LogService,
  ) {}

  // Primero el de primera compra ('primera_compra' va antes que 'rango_edad') y después los de edad, del menor al mayor
  async todos(): Promise<Cupon[]> {
    const cupones = await this.cupones.find({
      order: { tipo: 'ASC', edadMin: 'ASC', nombre: 'ASC' },
    });
    return cupones.map(aCupon);
  }

  // El que le corresponde hoy a una cuenta. Recibe el manager para que la compra lo calcule en su misma transacción
  async paraCuenta(usuarioId: string, manager: EntityManager = this.dataSource.manager): Promise<CuponAplicable | null> {
    // De a una: adentro de una transacción todas usan la misma conexión, y no puede llevar dos consultas a la vez
    const usuario = await manager.findOneByOrFail(Usuario, { id: usuarioId });
    const yaCompro = await manager.existsBy(Compra, { usuarioId, estado: 'pagada' }); // una cancelada no cuenta: el cupón se recupera
    const cupones = await manager.findBy(CuponEntidad, { activo: true });
    const mejor = mejorCupon(cupones.map(aCupon), {
      edad: edad(usuario.fechaNacimiento),
      yaCompro,
    });
    return (
      mejor && {
        id: mejor.id,
        nombre: mejor.nombre,
        tipo: mejor.tipo,
        porcentaje: mejor.porcentaje,
      }
    );
  }

  crear(dto: CuponDto, actor: Actor): Promise<Cupon> {
    return this.dataSource.transaction(async (manager) => {
      const cupon = manager.create(CuponEntidad, { ...aColumnas(dto), tipo: 'rango_edad' });
      controlarEdades(cupon);
      const guardado = await manager.save(cupon);
      await this.registrar(manager, actor, guardado, null, foto(guardado));
      return aCupon(guardado);
    });
  }

  modificar(id: string, dto: CuponDto, actor: Actor): Promise<Cupon> {
    return this.dataSource.transaction(async (manager) => {
      const cupon = await this.bloquear(manager, id);
      const antes = foto(cupon);
      if (cupon.tipo === 'primera_compra' && dto.nombre !== cupon.nombre) {
        throw new BadRequestException({
          mensaje: 'Al cupón de primera compra no se le cambia el nombre',
          campo: 'nombre',
        });
      }
      Object.assign(cupon, aColumnas(dto));
      controlarEdades(cupon);
      const guardado = await manager.save(cupon);
      await this.registrar(manager, actor, guardado, antes, foto(guardado));
      return aCupon(guardado);
    });
  }

  // Las compras que ya lo usaron conservan su descuento: cada una guarda el nombre y el porcentaje que se aplicó
  eliminar(id: string, actor: Actor): Promise<void> {
    return this.dataSource.transaction(async (manager) => {
      const cupon = await this.bloquear(manager, id);
      if (cupon.tipo === 'primera_compra') {
        throw new ConflictException({
          mensaje: 'El cupón de primera compra no se elimina. Podés desactivarlo.',
        });
      }
      await manager.delete(CuponEntidad, id);
      await this.registrar(manager, actor, cupon, foto(cupon), null);
    });
  }

  private async bloquear(manager: EntityManager, id: string): Promise<CuponEntidad> {
    const cupon = await manager.findOne(CuponEntidad, {
      where: { id },
      lock: { mode: 'pessimistic_write' },
    });
    if (!cupon) throw new NotFoundException({ mensaje: 'El cupón no existe' });
    return cupon;
  }

  private registrar(
    manager: EntityManager,
    actor: Actor,
    { id, nombre }: Pick<CuponEntidad, 'id' | 'nombre'>,
    antes: FotoLog | null,
    despues: FotoLog | null,
  ) {
    return this.log.registrarCambio(
      { actor, entidad: 'cupon', entidadId: id, nombre: `el cupón "${nombre}"`, antes, despues },
      manager,
    );
  }
}

// La base tiene la misma regla (cupones_condicion), pero así el mensaje dice qué falta
function controlarEdades({ tipo, edadMin, edadMax }: CuponEntidad): void {
  if (tipo === 'primera_compra') {
    if (edadMin !== null || edadMax !== null) {
      throw new BadRequestException({
        mensaje: 'El cupón de primera compra no usa edades',
        campo: 'edad_min',
      });
    }
    return;
  }
  if (edadMin === null) throw new BadRequestException({ mensaje: 'Falta la edad desde', campo: 'edad_min' });
  if (edadMax !== null && edadMax < edadMin) {
    throw new BadRequestException({
      mensaje: 'La edad "hasta" no puede ser menor que "desde"',
      campo: 'edad_max',
    });
  }
}

function aColumnas({ nombre, porcentaje, edad_min, edad_max, activo }: CuponDto) {
  return { nombre, porcentaje, edadMin: edad_min ?? null, edadMax: edad_max ?? null, activo };
}

function aCupon(c: CuponEntidad): Cupon {
  return {
    id: c.id,
    nombre: c.nombre,
    tipo: c.tipo,
    porcentaje: c.porcentaje,
    edad_min: c.edadMin,
    edad_max: c.edadMax,
    activo: c.activo,
    created_at: c.createdAt.toISOString(),
  };
}

function foto(cupon: CuponEntidad): FotoLog {
  const { id: _id, created_at: _creado, ...datos } = aCupon(cupon);
  return datos;
}
