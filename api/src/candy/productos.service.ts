import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import type { Producto } from '@picture-house/compartido';
import { DataSource, EntityManager, Repository } from 'typeorm';
import { ImagenesService } from '../archivos/imagenes.service.js';
import { Actor, FotoLog, LogService } from '../log/log.service.js';
import { CategoriaEntidad } from './categoria.entity.js';
import { ProductoDto } from './dto/producto.dto.js';
import { fotoOrden, reordenar } from './orden.js';
import { ProductoEntidad } from './producto.entity.js';

// Orden de bloqueo en el candy (el mismo motivo que en funciones/bloqueos.ts): categorías -> productos -> combos
@Injectable()
export class ProductosService {
  constructor(
    @InjectRepository(ProductoEntidad) private readonly productos: Repository<ProductoEntidad>,
    private readonly dataSource: DataSource,
    private readonly imagenes: ImagenesService,
    private readonly log: LogService,
  ) {}

  async todos(): Promise<Producto[]> {
    return (await this.productos.find({ order: { orden: 'ASC', nombre: 'ASC' } })).map(aProducto);
  }

  // El nombre repetido en la categoría lo rechaza la base y el filtro de errores lo traduce
  crear(dto: ProductoDto, actor: Actor): Promise<Producto> {
    return this.dataSource.transaction(async (manager) => {
      const categoria = await this.bloquearCategoria(manager, dto.categoria_id);
      await this.imagenes.exigirAprobada(manager, dto.imagen_url);
      const orden = await this.siguienteOrden(manager, categoria.id);
      const producto = await manager.save(manager.create(ProductoEntidad, { ...aColumnas(dto), categoria, orden }));
      await this.registrar(manager, actor, producto, null, foto(producto));
      return aProducto(producto);
    });
  }

  modificar(id: string, dto: ProductoDto, actor: Actor): Promise<Producto> {
    return this.dataSource.transaction(async (manager) => {
      const categoria = await this.bloquearCategoria(manager, dto.categoria_id);
      const producto = await this.bloquear(manager, id);
      const antes = foto(producto);

      // La que ya tenía se acepta aunque no esté en la galería
      if (dto.imagen_url !== producto.imagenUrl) await this.imagenes.exigirAprobada(manager, dto.imagen_url);
      // Si cambia de categoría va al final de la nueva; si no, conserva su lugar
      const orden =
        categoria.id === producto.categoriaId ? producto.orden : await this.siguienteOrden(manager, categoria.id);

      const guardado = await manager.save(Object.assign(producto, { ...aColumnas(dto), categoria, orden }));
      await this.registrar(manager, actor, guardado, antes, foto(guardado));
      return aProducto(guardado);
    });
  }

  // Los productos de UNA categoría: de cuál, sale del primero de la lista
  ordenar(ids: string[], actor: Actor): Promise<void> {
    return this.dataSource.transaction(async (manager) => {
      const primero = await manager.findOne(ProductoEntidad, {
        where: { id: ids[0] },
        relations: { categoria: true },
      });
      if (!primero) throw new NotFoundException({ mensaje: 'El producto no existe' });

      const productos = await manager.find(ProductoEntidad, {
        where: { categoriaId: primero.categoriaId },
        order: { id: 'ASC' },
        lock: { mode: 'pessimistic_write' },
      });
      const antes = fotoOrden(productos);
      const ordenados = await manager.save(reordenar(productos, ids));
      const nombre = `el orden de los productos de "${primero.categoria.nombre}"`;
      await this.log.registrarCambio(
        {
          actor,
          entidad: 'producto',
          entidadId: primero.categoriaId,
          nombre,
          antes,
          despues: fotoOrden(ordenados),
        },
        manager,
      );
    });
  }

  // Si está en un combo, la base lo rechaza (combo_items_producto_id_fkey). Las compras viejas conservan su nombre y su precio
  eliminar(id: string, actor: Actor): Promise<void> {
    return this.dataSource.transaction(async (manager) => {
      const producto = await this.bloquear(manager, id);
      await manager.delete(ProductoEntidad, id);
      await this.registrar(manager, actor, producto, foto(producto), null);
    });
  }

  // Primero se bloquea y después se lee con la categoría: con un JOIN no se puede bloquear (ver bloquearFunciones)
  private async bloquear(manager: EntityManager, id: string): Promise<ProductoEntidad> {
    const existe = await manager.findOne(ProductoEntidad, {
      where: { id },
      lock: { mode: 'pessimistic_write' },
    });
    if (!existe) throw new NotFoundException({ mensaje: 'El producto no existe' });
    return manager.findOneOrFail(ProductoEntidad, {
      where: { id },
      relations: { categoria: true },
    });
  }

  // "for key share" es el bloqueo más suave: solo impide que otro borre la categoría mientras se le pone un producto
  private async bloquearCategoria(manager: EntityManager, id: string): Promise<CategoriaEntidad> {
    const categoria = await manager.findOne(CategoriaEntidad, {
      where: { id },
      lock: { mode: 'for_key_share' },
    });
    if (!categoria)
      throw new BadRequestException({
        mensaje: 'La categoría elegida no existe',
        campo: 'categoria_id',
      });
    return categoria;
  }

  private async siguienteOrden(manager: EntityManager, categoriaId: string): Promise<number> {
    return ((await manager.maximum(ProductoEntidad, 'orden', { categoriaId })) ?? 0) + 1;
  }

  private registrar(
    manager: EntityManager,
    actor: Actor,
    { id, nombre }: Pick<ProductoEntidad, 'id' | 'nombre'>,
    antes: FotoLog | null,
    despues: FotoLog | null,
  ) {
    return this.log.registrarCambio(
      {
        actor,
        entidad: 'producto',
        entidadId: id,
        nombre: `el producto "${nombre}"`,
        antes,
        despues,
      },
      manager,
    );
  }
}

function aColumnas(dto: ProductoDto) {
  return {
    nombre: dto.nombre,
    descripcion: dto.descripcion || null,
    precio: dto.precio,
    costoPuntos: dto.costo_puntos ?? null,
    categoriaId: dto.categoria_id,
    imagenUrl: dto.imagen_url,
    activo: dto.activo,
  };
}

export function aProducto(p: ProductoEntidad): Producto {
  return {
    id: p.id,
    categoria_id: p.categoriaId,
    nombre: p.nombre,
    descripcion: p.descripcion,
    precio: p.precio,
    costo_puntos: p.costoPuntos,
    imagen_url: p.imagenUrl,
    orden: p.orden,
    activo: p.activo,
    created_at: p.createdAt.toISOString(),
  };
}

// En el log se lee el nombre de la categoría, no su id
function foto(producto: ProductoEntidad): FotoLog {
  const { id: _id, created_at: _creado, categoria_id: _categoria, orden: _orden, ...datos } = aProducto(producto);
  return { ...datos, categoria: producto.categoria.nombre };
}
