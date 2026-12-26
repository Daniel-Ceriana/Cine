import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, In, MoreThan, Repository } from 'typeorm';
import { hoyAr } from '../comun/fechas-ar.js';
import { FuncionEntidad } from '../funciones/funcion.entity.js';
import { PeliculaEntidad } from '../peliculas/pelicula.entity.js';
import { precioVigente } from '../precios/precio-vigente.js';
import { AlertaEstreno } from './alerta-estreno.entity.js';
import { Notificacion } from './notificacion.entity.js';

@Injectable()
export class AlertasService {
  constructor(
    @InjectRepository(AlertaEstreno) private readonly alertas: Repository<AlertaEstreno>,
    private readonly dataSource: DataSource,
  ) {}

  // Las películas de las que la cuenta espera el aviso
  async pendientes(usuarioId: string): Promise<string[]> {
    return (await this.alertas.findBy({ usuarioId, avisada: false })).map((a) => a.peliculaId);
  }

  async activar(peliculaId: string, usuarioId: string): Promise<void> {
    const pelicula = await this.dataSource.getRepository(PeliculaEntidad).findOneBy({ id: peliculaId, activa: true });
    if (!pelicula) throw new NotFoundException({ mensaje: 'La película no existe o ya no está en cartelera' });
    if (pelicula.fechaEstreno <= hoyAr() || (await this.conVentaAbierta([peliculaId])).length > 0) {
      throw new ConflictException({ mensaje: 'La venta de esta película ya está abierta: no hace falta el aviso' });
    }
    // Si ya se le había avisado (y después el estreno se postergó), vuelve a quedar pendiente
    await this.alertas.upsert({ peliculaId, usuarioId, avisada: false, avisadaAt: null }, ['peliculaId', 'usuarioId']);
  }

  async quitar(peliculaId: string, usuarioId: string): Promise<void> {
    await this.alertas.delete({ peliculaId, usuarioId });
  }

  // Convierte en notificaciones las alertas de la cuenta cuya venta ya abrió. La web lo pide al entrar: así no hace falta una tarea
  // programada, que en Render no correría con el servidor dormido.
  async revisar(usuarioId: string): Promise<void> {
    const abiertas = await this.conVentaAbierta(await this.pendientes(usuarioId));
    for (const pelicula of abiertas) {
      await this.dataSource.transaction(async (manager) => {
        // Solo si seguía pendiente: con dos pestañas a la vez, avisa una sola
        const { affected } = await manager.update(
          AlertaEstreno,
          { usuarioId, peliculaId: pelicula.id, avisada: false },
          { avisada: true, avisadaAt: new Date() },
        );
        if (!affected) return;
        await manager.insert(Notificacion, {
          usuarioId,
          peliculaId: pelicula.id,
          tipo: 'estreno',
          titulo: 'Ya se pueden comprar entradas',
          mensaje: `Se abrió la venta de ${pelicula.nombre}. ¡Elegí tu función!`,
        });
      });
    }
  }

  // De estas películas, las que hoy tienen alguna función a la venta. Es la misma regla que usa la compra (precioVigente)
  private async conVentaAbierta(ids: string[]): Promise<PeliculaEntidad[]> {
    if (ids.length === 0) return [];
    const funciones = await this.dataSource.getRepository(FuncionEntidad).find({
      where: { activa: true, inicio: MoreThan(new Date()), pelicula: { id: In(ids), activa: true } },
      relations: { pelicula: true },
    });
    const aLaVenta = funciones.filter((f) => precioVigente(f) !== null).map((f) => f.pelicula);
    return [...new Map(aLaVenta.map((p) => [p.id, p])).values()]; // una vez cada una
  }
}
