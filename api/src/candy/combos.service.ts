import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import type { Combo } from '@picture-house/compartido';
import { DataSource, EntityManager, FindOptionsWhere, In, Repository } from 'typeorm';
import { ImagenesService } from '../archivos/imagenes.service.js';
import { Actor, FotoLog, LogService } from '../log/log.service.js';
import { ComboItemEntidad } from './combo-item.entity.js';
import { ComboEntidad } from './combo.entity.js';
import { ComboDto } from './dto/combo.dto.js';
import { fotoOrden, reordenar } from './orden.js';
import { ProductoEntidad } from './producto.entity.js';

@Injectable()
export class CombosService {
  constructor(
    @InjectRepository(ComboEntidad) private readonly combos: Repository<ComboEntidad>,
    private readonly dataSource: DataSource,
    private readonly imagenes: ImagenesService,
    private readonly log: LogService,
  ) {}

  // Para el admin: todos, también los que hoy no se pueden vender
  async todos(): Promise<Combo[]> {
    return (await buscar(this.combos.manager, {})).map(aCombo);
  }

  // Para el cliente: activos y con todos sus productos disponibles. Los destacados van primero.
  async disponibles(): Promise<Combo[]> {
    const combos = (await buscar(this.combos.manager, { activo: true })).filter(sePuedeVender);
    return combos.sort((a, b) => Number(b.destacado) - Number(a.destacado)).map(aCombo); // sort conserva el orden entre iguales
  }

  crear(dto: ComboDto, actor: Actor): Promise<Combo> {
    return this.dataSource.transaction(async (manager) => {
      await this.bloquearProductos(manager, dto);
      await this.imagenes.exigirAprobada(manager, dto.imagen_url);
      const orden = ((await manager.maximum(ComboEntidad, 'orden', {})) ?? 0) + 1;
      const { id } = await manager.save(manager.create(ComboEntidad, { ...aColumnas(dto), orden }));
      return this.guardarItems(manager, id, dto, null, actor);
    });
  }

  modificar(id: string, dto: ComboDto, actor: Actor): Promise<Combo> {
    return this.dataSource.transaction(async (manager) => {
      await this.bloquearProductos(manager, dto);
      const combo = await this.bloquear(manager, id);
      // La que ya tenía se acepta aunque no esté en la galería
      if (dto.imagen_url !== combo.imagenUrl) await this.imagenes.exigirAprobada(manager, dto.imagen_url);
      const antes = foto(combo);
      await manager.update(ComboEntidad, id, aColumnas(dto));
      return this.guardarItems(manager, id, dto, antes, actor);
    });
  }

  ordenar(ids: string[], actor: Actor): Promise<void> {
    return this.dataSource.transaction(async (manager) => {
      const combos = await manager.find(ComboEntidad, {
        order: { id: 'ASC' },
        lock: { mode: 'pessimistic_write' },
      });
      const antes = fotoOrden(combos);
      const ordenados = await manager.save(reordenar(combos, ids));
      await this.log.registrarCambio(
        {
          actor,
          entidad: 'combo',
          entidadId: 'orden',
          nombre: 'el orden de los combos',
          antes,
          despues: fotoOrden(ordenados),
        },
        manager,
      );
    });
  }

  // Sus renglones se borran solos (on delete cascade). Las compras viejas conservan el nombre y el precio
  eliminar(id: string, actor: Actor): Promise<void> {
    return this.dataSource.transaction(async (manager) => {
      const combo = await this.bloquear(manager, id);
      await manager.delete(ComboEntidad, id);
      await this.registrar(manager, actor, combo, foto(combo), null);
    });
  }

  // Los renglones se borran y se cargan de nuevo: es más simple que comparar cuál se agregó, cuál se sacó y cuál cambió. Va todo en
  // la misma transacción, así que nadie llega a ver el combo vacío.
  private async guardarItems(
    manager: EntityManager,
    comboId: string,
    dto: ComboDto,
    antes: FotoLog | null,
    actor: Actor,
  ): Promise<Combo> {
    await manager.delete(ComboItemEntidad, { comboId });
    await manager.insert(
      ComboItemEntidad,
      dto.items.map((i) => ({ comboId, productoId: i.producto_id, cantidad: i.cantidad })),
    );
    const [guardado] = await buscar(manager, { id: comboId });
    await this.registrar(manager, actor, guardado, antes, foto(guardado));
    return aCombo(guardado);
  }

  // Un producto inactivo se puede poner igual: el combo queda guardado y no se vende hasta que se active
  private async bloquearProductos(manager: EntityManager, { items }: ComboDto): Promise<void> {
    const productos = await manager.find(ProductoEntidad, {
      where: { id: In(items.map((i) => i.producto_id)) },
      order: { id: 'ASC' },
      lock: { mode: 'for_key_share' },
    });
    if (productos.length !== items.length) {
      throw new BadRequestException({
        mensaje: 'Alguno de los productos elegidos no existe',
        campo: 'items',
      });
    }
  }

  private async bloquear(manager: EntityManager, id: string): Promise<ComboEntidad> {
    const existe = await manager.findOne(ComboEntidad, {
      where: { id },
      lock: { mode: 'pessimistic_write' },
    });
    if (!existe) throw new NotFoundException({ mensaje: 'El combo no existe' });
    return (await buscar(manager, { id }))[0];
  }

  private registrar(
    manager: EntityManager,
    actor: Actor,
    { id, nombre }: Pick<ComboEntidad, 'id' | 'nombre'>,
    antes: FotoLog | null,
    despues: FotoLog | null,
  ) {
    return this.log.registrarCambio(
      { actor, entidad: 'combo', entidadId: id, nombre: `el combo "${nombre}"`, antes, despues },
      manager,
    );
  }
}

// Con sus renglones, el producto de cada uno y la categoría de cada producto, todo en una consulta
function buscar(manager: EntityManager, where: FindOptionsWhere<ComboEntidad>): Promise<ComboEntidad[]> {
  return manager.find(ComboEntidad, {
    where,
    relations: { items: { producto: { categoria: true } } },
    order: { orden: 'ASC', nombre: 'ASC', items: { producto: { nombre: 'ASC' } } },
  });
}

// Un producto está disponible si él y su categoría están activos. Con uno solo que falte, el combo no se vende
export function sePuedeVender({ activo, items }: ComboEntidad): boolean {
  return activo && items.length > 0 && items.every(({ producto }) => producto.activo && producto.categoria.activa);
}

function aColumnas(dto: ComboDto) {
  return {
    nombre: dto.nombre,
    descripcion: dto.descripcion || null,
    imagenUrl: dto.imagen_url,
    precio: dto.precio,
    activo: dto.activo,
    destacado: dto.destacado,
  };
}

function aCombo(c: ComboEntidad): Combo {
  return {
    id: c.id,
    nombre: c.nombre,
    descripcion: c.descripcion,
    imagen_url: c.imagenUrl,
    precio: c.precio,
    orden: c.orden,
    activo: c.activo,
    destacado: c.destacado,
    created_at: c.createdAt.toISOString(),
    combo_items: c.items.map(({ productoId, cantidad, producto }) => ({
      producto_id: productoId,
      cantidad,
      productos: {
        nombre: producto.nombre,
        precio: producto.precio,
        activo: producto.activo,
        categorias_producto: { activa: producto.categoria.activa },
      },
    })),
  };
}

function foto(combo: ComboEntidad): FotoLog {
  const { id: _id, created_at: _creado, orden: _orden, combo_items, ...datos } = aCombo(combo);
  return {
    ...datos,
    productos: combo_items.map((i) => `${i.cantidad} ${i.productos.nombre}`).join(', '),
  };
}
