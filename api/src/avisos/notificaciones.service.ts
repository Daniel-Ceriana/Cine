import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import type { Notificacion as NotificacionJson } from '@picture-house/compartido';
import { Repository } from 'typeorm';
import { Notificacion } from './notificacion.entity.js';

@Injectable()
export class NotificacionesService {
  constructor(@InjectRepository(Notificacion) private readonly notificaciones: Repository<Notificacion>) {}

  // De la más nueva a la más vieja
  async mias(usuarioId: string): Promise<NotificacionJson[]> {
    const lista = await this.notificaciones.find({ where: { usuarioId }, order: { createdAt: 'DESC' } });
    return lista.map((n) => ({
      id: n.id,
      tipo: n.tipo,
      titulo: n.titulo,
      mensaje: n.mensaje,
      pelicula_id: n.peliculaId,
      leida: n.leida,
      created_at: n.createdAt.toISOString(),
    }));
  }

  // El id viene en la dirección, así que se busca junto con la cuenta: la de otra persona "no existe"
  async marcarLeida(id: string, usuarioId: string): Promise<void> {
    const { affected } = await this.notificaciones.update({ id, usuarioId }, { leida: true });
    if (!affected) throw new NotFoundException({ mensaje: 'La notificación no existe' });
  }

  async marcarTodasLeidas(usuarioId: string): Promise<void> {
    await this.notificaciones.update({ usuarioId, leida: false }, { leida: true });
  }
}
