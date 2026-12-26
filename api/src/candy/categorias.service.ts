import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import type { CategoriaConProductos, CategoriaProducto } from '@picture-house/compartido';
import { DataSource, EntityManager, Repository } from 'typeorm';
import { Actor, FotoLog, LogService } from '../log/log.service.js';
import { CategoriaEntidad } from './categoria.entity.js';
import { CategoriaDto } from './dto/categoria.dto.js';
import { fotoOrden, reordenar } from './orden.js';
import { ProductoEntidad } from './producto.entity.js';
import { aProducto } from './productos.service.js';

@Injectable()
export class CategoriasService {
  constructor(
    @InjectRepository(CategoriaEntidad) private readonly categorias: Repository<CategoriaEntidad>,
    @InjectRepository(ProductoEntidad) private readonly productos: Repository<ProductoEntidad>,
    private readonly dataSource: DataSource,
    private readonly log: LogService,
  ) {}

  // Para el cliente: productos activos de categorías activas, agrupados. Una categoría sin nada para vender no aparece.
  async catalogoActivo(): Promise<CategoriaConProductos[]> {
    const [categorias, productos] = await Promise.all([
      this.categorias.find({ where: { activa: true }, order: { orden: 'ASC', nombre: 'ASC' } }),
      this.productos.find({ where: { activo: true }, order: { orden: 'ASC', nombre: 'ASC' } }),
    ]);
    return categorias
      .map((c) => ({
        ...aCategoria(c),
        productos: productos.filter((p) => p.categoriaId === c.id).map(aProducto),
      }))
      .filter((c) => c.productos.length > 0);
  }

  async todas(): Promise<CategoriaProducto[]> {
    return (await this.categorias.find({ order: { orden: 'ASC', nombre: 'ASC' } })).map(aCategoria);
  }

  // El nombre repetido lo rechaza la base (categorias_producto_nombre_unico) y el filtro de errores lo traduce
  crear({ nombre, activa }: CategoriaDto, actor: Actor): Promise<CategoriaProducto> {
    return this.dataSource.transaction(async (manager) => {
      const ultimo = (await manager.maximum(CategoriaEntidad, 'orden', {})) ?? 0;
      const categoria = await manager.save(manager.create(CategoriaEntidad, { nombre, activa, orden: ultimo + 1 }));
      await this.registrar(manager, actor, categoria, null, foto(categoria));
      return aCategoria(categoria);
    });
  }

  modificar(id: string, { nombre, activa }: CategoriaDto, actor: Actor): Promise<CategoriaProducto> {
    return this.dataSource.transaction(async (manager) => {
      const categoria = await this.bloquear(manager, id);
      const antes = foto(categoria);
      const guardada = await manager.save(Object.assign(categoria, { nombre, activa }));
      await this.registrar(manager, actor, guardada, antes, foto(guardada));
      return aCategoria(guardada);
    });
  }

  ordenar(ids: string[], actor: Actor): Promise<void> {
    return this.dataSource.transaction(async (manager) => {
      const categorias = await manager.find(CategoriaEntidad, {
        order: { id: 'ASC' },
        lock: { mode: 'pessimistic_write' },
      });
      const antes = fotoOrden(categorias);
      const ordenadas = await manager.save(reordenar(categorias, ids));
      await this.log.registrarCambio(
        {
          actor,
          entidad: 'categoria',
          entidadId: 'orden',
          nombre: 'el orden de las categorías',
          antes,
          despues: fotoOrden(ordenadas),
        },
        manager,
      );
    });
  }

  // Solo si no tiene productos: si tiene, la base la rechaza (productos_categoria_id_fkey) y hay que desactivarla
  eliminar(id: string, actor: Actor): Promise<void> {
    return this.dataSource.transaction(async (manager) => {
      const categoria = await this.bloquear(manager, id);
      await manager.delete(CategoriaEntidad, id);
      await this.registrar(manager, actor, categoria, foto(categoria), null);
    });
  }

  private async bloquear(manager: EntityManager, id: string): Promise<CategoriaEntidad> {
    const categoria = await manager.findOne(CategoriaEntidad, {
      where: { id },
      lock: { mode: 'pessimistic_write' },
    });
    if (!categoria) throw new NotFoundException({ mensaje: 'La categoría no existe' });
    return categoria;
  }

  private registrar(
    manager: EntityManager,
    actor: Actor,
    { id, nombre }: Pick<CategoriaEntidad, 'id' | 'nombre'>,
    antes: FotoLog | null,
    despues: FotoLog | null,
  ) {
    return this.log.registrarCambio(
      {
        actor,
        entidad: 'categoria',
        entidadId: id,
        nombre: `la categoría "${nombre}"`,
        antes,
        despues,
      },
      manager,
    );
  }
}

function aCategoria({ id, nombre, orden, activa, createdAt }: CategoriaEntidad): CategoriaProducto {
  return { id, nombre, orden, activa, created_at: createdAt.toISOString() };
}

function foto({ nombre, activa }: CategoriaEntidad): FotoLog {
  return { nombre, activa };
}
