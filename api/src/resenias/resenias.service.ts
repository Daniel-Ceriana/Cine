import { ForbiddenException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import type { MiPelicula, PuntuacionPelicula, Resenia, ReseniasDePelicula } from '@picture-house/compartido';
import { DataSource, LessThanOrEqual, Repository } from 'typeorm';
import { Compra } from '../compras/compra.entity.js';
import { ReseniaDto } from './dto/resenia.dto.js';
import { ReseniaEntidad } from './resenia.entity.js';

@Injectable()
export class ReseniasService {
  constructor(
    @InjectRepository(ReseniaEntidad) private readonly resenias: Repository<ReseniaEntidad>,
    private readonly dataSource: DataSource,
  ) {}

  // Las reseñas de una película. La de quien pregunta va aparte: así no hace falta mandar de qué cuenta es cada una
  async dePelicula(peliculaId: string, usuarioId: string | null): Promise<ReseniasDePelicula> {
    const [lista, [puntuacion], puede] = await Promise.all([
      this.resenias.find({ where: { peliculaId }, relations: { usuario: true }, order: { createdAt: 'DESC' } }),
      this.puntuaciones(peliculaId),
      usuarioId ? this.vio(peliculaId, usuarioId) : false,
    ]);
    const mia = lista.find((r) => r.usuarioId === usuarioId);
    return {
      promedio: puntuacion?.promedio ?? null,
      cantidad: puntuacion?.cantidad ?? 0,
      puede_resenar: puede,
      mia: mia ? aResenia(mia) : null,
      otras: lista.filter((r) => r !== mia).map(aResenia),
    };
  }

  // Promedio (con un decimal) y cantidad de cada película que tiene reseñas, o de una sola
  puntuaciones(peliculaId: string | null = null): Promise<PuntuacionPelicula[]> {
    return this.dataSource.query<PuntuacionPelicula[]>(
      `select pelicula_id, round(avg(estrellas), 1)::float as promedio, count(*)::int as cantidad
         from resenias
        where $1::uuid is null or pelicula_id = $1
        group by pelicula_id`,
      [peliculaId],
    );
  }

  async guardar(peliculaId: string, { estrellas, comentario }: ReseniaDto, usuarioId: string): Promise<void> {
    if (!(await this.vio(peliculaId, usuarioId))) {
      throw new ForbiddenException({ mensaje: 'Solo podés reseñar una película después de verla' });
    }
    // upsert: la crea y, si la cuenta ya tenía una de esta película, la modifica. Es una sola orden para la base (insert ... on
    // conflict): con "buscar y después guardar", dos pedidos a la vez podrían querer crearla los dos.
    await this.resenias.upsert(
      { peliculaId, usuarioId, estrellas, comentario: comentario || null, updatedAt: new Date() },
      ['peliculaId', 'usuarioId'],
    );
  }

  async eliminar(peliculaId: string, usuarioId: string): Promise<void> {
    await this.resenias.delete({ peliculaId, usuarioId });
  }

  // Las películas que vio la cuenta, de la más reciente a la más vieja, con su reseña si hizo una
  misPeliculas(usuarioId: string): Promise<MiPelicula[]> {
    return this.dataSource.query<MiPelicula[]>(
      `select p.id as pelicula_id, p.nombre, p.imagen_url, max(f.inicio) as ultima_funcion,
              r.estrellas, r.comentario, r.updated_at as resenia_fecha
         from compras c
         join funciones f     on f.id = c.funcion_id
         join peliculas p     on p.id = f.pelicula_id
         left join resenias r on r.pelicula_id = p.id and r.usuario_id = c.usuario_id
        where c.usuario_id = $1 and c.estado = 'pagada' and f.inicio <= now()
        group by p.id, r.id
        order by ultima_funcion desc`,
      [usuarioId],
    );
  }

  // Vio la película = tiene una compra pagada (y no cancelada) de una función que ya empezó
  private vio(peliculaId: string, usuarioId: string): Promise<boolean> {
    return this.dataSource
      .getRepository(Compra)
      .existsBy({ usuarioId, estado: 'pagada', funcion: { peliculaId, inicio: LessThanOrEqual(new Date()) } });
  }
}

function aResenia(r: ReseniaEntidad): Resenia {
  return {
    id: r.id,
    autor: `${r.usuario.nombre} ${r.usuario.apellido.charAt(0)}.`,
    estrellas: r.estrellas,
    comentario: r.comentario,
    created_at: r.createdAt.toISOString(),
  };
}
