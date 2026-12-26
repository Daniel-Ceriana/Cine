import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import type { CarpetaImagen, Imagen } from '@picture-house/compartido';
import { DataSource, EntityManager, Repository } from 'typeorm';
import { Actor, LogService } from '../log/log.service.js';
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
    if (!(await manager.existsBy(ImagenEntidad, { url }))) {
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
}

// 'poster_dune-2.jpg' -> 'poster dune 2'. Multer entrega el nombre en latin1 aunque el navegador lo mande en UTF-8.
export function nombreLegible(original: string): string {
  const texto = Buffer.from(original, 'latin1').toString('utf8');
  const nombre = texto.replace(/\.[^.]*$/, '').replace(/[_-]+/g, ' ').trim().slice(0, 150);
  return nombre || 'Imagen';
}

function aImagen({ id, url, nombre, carpeta }: ImagenEntidad): Imagen {
  return { id, url, nombre, carpeta };
}
