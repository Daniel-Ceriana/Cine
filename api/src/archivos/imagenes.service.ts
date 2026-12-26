import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import type { CarpetaImagen, Imagen } from '@picture-house/compartido';
import { DataSource, EntityManager, Repository } from 'typeorm';
import { ComboEntidad } from '../candy/combo.entity.js';
import { ProductoEntidad } from '../candy/producto.entity.js';
import { Actor, LogService } from '../log/log.service.js';
import { PeliculaEntidad } from '../peliculas/pelicula.entity.js';
import { ArchivosService } from './archivos.service.js';
import { ImagenEntidad } from './imagen.entity.js';
import { esImagenPermitida } from './tipo-imagen.js';

@Injectable()
export class ImagenesService {
  constructor(
    @InjectRepository(ImagenEntidad) private readonly imagenes: Repository<ImagenEntidad>,
    private readonly dataSource: DataSource,
    private readonly archivos: ArchivosService,
    private readonly log: LogService,
  ) {}

  // La galería sale de la base, no de Cloudinary: es más rápida y funciona aunque Cloudinary no esté configurado
  async galeria(carpeta: CarpetaImagen): Promise<Imagen[]> {
    return (await this.imagenes.find({ where: { carpeta }, order: { createdAt: 'DESC', nombre: 'ASC' } })).map(aImagen);
  }

  // Las películas solo pueden usar imágenes de la galería: si no, cualquier admin de la demo podría mostrar una imagen de
  // cualquier página llamando a la API sin pasar por la pantalla
  async exigirAprobada(manager: EntityManager, url: string): Promise<void> {
    // El candado evita que la borren (eliminar) entre este control y el guardado. FOR KEY SHARE no frena a quien la está usando
    // al mismo tiempo en otra película, solo a quien la quiere borrar.
    if (!(await manager.findOne(ImagenEntidad, { where: { url }, lock: { mode: 'for_key_share' } }))) {
      throw new BadRequestException({ mensaje: 'Elegí una imagen de la galería', campo: 'imagen_url' });
    }
  }

  async subir(archivo: Express.Multer.File | undefined, carpeta: CarpetaImagen, actor: Actor): Promise<Imagen> {
    if (!archivo) throw new BadRequestException({ mensaje: 'Falta elegir la imagen', campo: 'archivo' });
    if (!esImagenPermitida(archivo.buffer)) {
      throw new BadRequestException({ mensaje: 'La imagen tiene que ser JPG, PNG o WebP', campo: 'archivo' });
    }

    // Cloudinary no participa de la transacción: no se puede "deshacer" con un rollback. Por eso se sube primero y, si
    // después falla la base, se borra a mano.
    const { url, publicId } = await this.archivos.subir(archivo.buffer, carpeta);
    try {
      return await this.dataSource.transaction(async (manager) => {
        const nombre = nombreLegible(archivo.originalname);
        const imagen = await manager.save(manager.create(ImagenEntidad, { url, publicId, nombre, carpeta }));
        await this.log.registrar(
          {
            actor,
            accion: 'crear',
            entidad: 'imagen',
            entidadId: imagen.id,
            descripcion: `Subió la imagen "${nombre}"`,
            detalle: { datos: { nombre, carpeta } },
          },
          manager,
        );
        return aImagen(imagen);
      });
    } catch (e) {
      await this.archivos.borrar(publicId);
      throw e;
    }
  }

  // Al revés que al subir: primero la base y después Cloudinary. Si falla lo segundo queda un archivo que nadie ve; en el otro orden
  // podría quedar una película con la imagen rota.
  async eliminar(id: string, actor: Actor): Promise<void> {
    const publicId = await this.dataSource.transaction(async (manager) => {
      const imagen = await manager.findOne(ImagenEntidad, { where: { id }, lock: { mode: 'pessimistic_write' } });
      if (!imagen) throw new NotFoundException({ mensaje: 'La imagen no existe o ya se eliminó' });
      if (imagen.base) throw new ConflictException({ mensaje: 'Es una imagen original del proyecto: no se puede eliminar' });

      const usos = await this.usos(manager, imagen.url);
      if (usos.length > 0) {
        const mas = usos.length > 3 ? ` y ${usos.length - 3} más` : '';
        throw new ConflictException({ mensaje: `No se puede eliminar porque está en uso: ${usos.slice(0, 3).join(', ')}${mas}` });
      }

      await manager.delete(ImagenEntidad, id);
      const { nombre, carpeta } = imagen;
      const datosLog = { actor, entidad: 'imagen', entidadId: id, nombre: `la imagen "${nombre}"` } as const;
      await this.log.registrarCambio({ ...datosLog, antes: { nombre, carpeta }, despues: null }, manager);
      return imagen.publicId;
    });
    if (publicId) await this.archivos.borrar(publicId);
  }

  // Quién la está usando, también si está inactivo: al reactivarlo tiene que tener su imagen
  private async usos(manager: EntityManager, imagenUrl: string): Promise<string[]> {
    const peliculas = await manager.findBy(PeliculaEntidad, { imagenUrl });
    const productos = await manager.findBy(ProductoEntidad, { imagenUrl });
    const combos = await manager.findBy(ComboEntidad, { imagenUrl });
    return [
      ...peliculas.map((p) => `la película "${p.nombre}"`),
      ...productos.map((p) => `el producto "${p.nombre}"`),
      ...combos.map((c) => `el combo "${c.nombre}"`),
    ];
  }
}

// 'poster_dune-2.jpg' -> 'poster dune 2'. Multer entrega el nombre en latin1 aunque el navegador lo mande en UTF-8.
export function nombreLegible(original: string): string {
  const texto = Buffer.from(original, 'latin1').toString('utf8');
  const nombre = texto.replace(/\.[^.]*$/, '').replace(/[_-]+/g, ' ').trim().slice(0, 150);
  return nombre || 'Imagen';
}

function aImagen({ id, url, nombre, carpeta, base }: ImagenEntidad): Imagen {
  return { id, url, nombre, carpeta, base };
}
