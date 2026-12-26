import { BadGatewayException, Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { CarpetaImagen } from '@picture-house/compartido';
import { v2 as cloudinary } from 'cloudinary';
import { randomUUID } from 'node:crypto';
import type { VariablesEntorno } from '../configuracion/variables-entorno.js';

export interface ArchivoSubido {
  url: string;
  publicId: string;
}

// Lo ÚNICO del proyecto que sabe que las imágenes están en Cloudinary. El resto pide "subir" y "borrar": para cambiar de
// proveedor se toca solo este archivo, y las pruebas lo reemplazan por uno falso.
@Injectable()
export class ArchivosService {
  private readonly logger = new Logger('Archivos');
  private readonly carpetaBase: string;
  private readonly disponible: boolean;

  constructor(config: ConfigService<VariablesEntorno, true>) {
    // La cuenta es una sola para local y producción: cada uno en su carpeta, para no mezclar las pruebas. En "base" están los
    // pósters del proyecto (datos/peliculas.ts) y desde acá no se escribe nunca.
    this.carpetaBase = `picture-house/${config.get('ENTORNO', { infer: true }) === 'local' ? 'local' : 'subidas'}`;

    const direccion = config.get('CLOUDINARY_URL', { infer: true }); // cloudinary://clave:secreto@nombre
    this.disponible = !!direccion;
    if (direccion) {
      const [clave, secreto, nombre] = direccion.replace('cloudinary://', '').split(/[:@]/);
      cloudinary.config({ api_key: clave, api_secret: secreto, cloud_name: nombre, secure: true });
    }
  }

  async subir(contenido: Buffer, carpeta: CarpetaImagen): Promise<ArchivoSubido> {
    if (!this.disponible) {
      throw new ServiceUnavailableException({ mensaje: 'Subir imágenes no está configurado en este servidor (falta CLOUDINARY_URL)' });
    }
    const destino = `${this.carpetaBase}/${carpeta}`;
    try {
      const datos = await new Promise<{ secure_url: string; public_id: string }>((listo, fallo) => {
        cloudinary.uploader
          .upload_stream(
            {
              public_id: `${destino}/${randomUUID()}`, // el nombre original no se usa: puede traer datos o repetirse
              asset_folder: destino,
              resource_type: 'image',
              allowed_formats: ['jpg', 'png', 'webp'], // segundo control, del lado de Cloudinary
              transformation: { width: 1200, height: 1200, crop: 'limit' }, // guarda la achicada, no la original
              timeout: 30_000,
            },
            (error, resultado) => {
              if (resultado) listo(resultado);
              else fallo(new Error(error?.message ?? 'Cloudinary no respondió'));
            },
          )
          .end(contenido);
      });
      return { url: datos.secure_url, publicId: datos.public_id };
    } catch (e) {
      this.logger.error(`No se pudo subir la imagen: ${(e as Error).message}`);
      throw new BadGatewayException({ mensaje: 'No se pudo subir la imagen. Probá de nuevo en un rato.' });
    }
  }

  // Si falla, la imagen queda ocupando lugar pero nadie la ve: se anota y se sigue
  async borrar(publicId: string): Promise<void> {
    try {
      // invalidate: borra también las copias que Cloudinary reparte por el mundo. Si no, la dirección vieja sigue andando un tiempo
      await cloudinary.uploader.destroy(publicId, { invalidate: true });
    } catch (e) {
      this.logger.warn(`No se pudo borrar ${publicId}: ${(e as Error).message}`);
    }
  }
}
