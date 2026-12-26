import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import type { Genero, Pelicula, ResumenCancelacion } from '@picture-house/compartido';
import { And, DataSource, EntityManager, FindOptionsWhere, In, LessThan, MoreThan, Repository } from 'typeorm';
import { ImagenesService } from '../archivos/imagenes.service.js';
import type { UsuarioSesion } from '../auth/usuario-sesion.js';
import { momentoAr, momentoLegible } from '../comun/fechas-ar.js';
import { CancelacionesService } from '../compras/cancelaciones.service.js';
import { bloquearFunciones, bloquearSalas } from '../funciones/bloqueos.js';
import { FuncionEntidad } from '../funciones/funcion.entity.js';
import { calcularFinBloqueo } from '../funciones/horarios.js';
import { Actor, FotoLog, LogService } from '../log/log.service.js';
import { PeliculaDto } from './dto/pelicula.dto.js';
import { GeneroEntidad } from './genero.entity.js';
import { PeliculaEntidad } from './pelicula.entity.js';

@Injectable()
export class PeliculasService {
  constructor(
    @InjectRepository(PeliculaEntidad) private readonly peliculas: Repository<PeliculaEntidad>,
    @InjectRepository(GeneroEntidad) private readonly generos: Repository<GeneroEntidad>,
    @InjectRepository(FuncionEntidad) private readonly funciones: Repository<FuncionEntidad>,
    private readonly dataSource: DataSource,
    private readonly imagenes: ImagenesService,
    private readonly cancelaciones: CancelacionesService,
    private readonly log: LogService,
  ) {}

  // ---------------------------------------------------------------- lectura

  // De la más nueva a la más vieja
  async listar(soloActivas: boolean): Promise<Pelicula[]> {
    return this.buscar(soloActivas ? { activa: true } : {});
  }

  async una(id: string, soloActiva: boolean): Promise<Pelicula> {
    const [pelicula] = await this.buscar(soloActiva ? { id, activa: true } : { id });
    if (!pelicula) throw new NotFoundException({ mensaje: 'La película no existe o ya no está en cartelera' });
    return pelicula;
  }

  listarGeneros(): Promise<Genero[]> {
    return this.generos.find({ order: { nombre: 'ASC' } });
  }

  // Ranking por entradas vendidas en los últimos días. Las compras canceladas no cuentan (sus butacas quedan liberadas).
  async masVendidas(dias: number, limite: number): Promise<Pelicula[]> {
    const ranking = await this.dataSource.query<{ id: string }[]>(
      `select p.id
         from compra_butacas cb
         join compras c   on c.id = cb.compra_id
         join funciones f on f.id = cb.funcion_id
         join peliculas p on p.id = f.pelicula_id
        where cb.estado = 'vendida' and c.estado = 'pagada' and p.activa
          and c.pagada_at >= now() - make_interval(days => $1)
        group by p.id
        order by count(*) desc, p.nombre
        limit $2`,
      [dias, limite],
    );
    const peliculas = await this.buscar({ id: In(ranking.map((r) => r.id)) });
    return ranking.flatMap((r) => peliculas.filter((p) => p.id === r.id)); // en el orden del ranking
  }

  private async buscar(where: FindOptionsWhere<PeliculaEntidad>): Promise<Pelicula[]> {
    const peliculas = await this.peliculas.find({
      where,
      relations: { generos: true },
      order: { createdAt: 'DESC', nombre: 'ASC', generos: { nombre: 'ASC' } },
    });
    return peliculas.map(aPelicula);
  }

  // Qué funciones se cancelarían si el estreno pasa a esta fecha
  async resumenPostergacion(id: string, fecha: string, actor: UsuarioSesion): Promise<ResumenCancelacion> {
    const funciones = await this.funciones.find({ where: antesDelEstreno(id, fecha), relations: { pelicula: true, sala: true } });
    return this.cancelaciones.resumen(funciones, actor);
  }

  // ---------------------------------------------------------------- cambios

  // La película y sus géneros se guardan juntos: antes eran dos pedidos, y si fallaba el segundo quedaba a medias
  crear(dto: PeliculaDto, actor: Actor): Promise<Pelicula> {
    return this.dataSource.transaction(async (manager) => {
      const datos = await this.preparar(manager, dto);
      const guardada = await manager.save(manager.create(PeliculaEntidad, datos));
      await this.registrar(manager, actor, null, guardada);
      return aPelicula(guardada);
    });
  }

  modificar(id: string, dto: PeliculaDto, actor: UsuarioSesion): Promise<Pelicula> {
    return this.dataSource.transaction(async (manager) => {
      const repositorio = manager.getRepository(PeliculaEntidad);
      // Primero se bloquea y después se lee con los géneros (ver bloquearFunciones: con un JOIN no se puede bloquear)
      const existe = await repositorio.findOne({ where: { id }, lock: { mode: 'pessimistic_write' } });
      if (!existe) throw new NotFoundException({ mensaje: 'La película no existe' });
      const pelicula = await repositorio.findOneOrFail({ where: { id }, relations: { generos: true } });
      const antes = foto(pelicula);
      const { fechaEstreno, duracionMinutos } = pelicula;

      // save() compara con lo que hay en la base: actualiza las columnas que cambiaron y, en pelicula_generos, agrega los
      // géneros nuevos y borra los que se sacaron
      Object.assign(pelicula, await this.preparar(manager, dto, pelicula.imagenUrl));
      const guardada = await repositorio.save(pelicula);

      if (guardada.duracionMinutos !== duracionMinutos) await bloquearSalas(manager); // antes que las funciones (bloqueos.ts)

      // Primero se cancela lo que queda antes del estreno, así no molesta al recalcular los horarios
      if (guardada.fechaEstreno > fechaEstreno) {
        const aCancelar = await bloquearFunciones(manager, antesDelEstreno(id, guardada.fechaEstreno));
        await this.cancelaciones.cancelarFunciones(manager, aCancelar, actor);
      }
      if (guardada.duracionMinutos !== duracionMinutos) await this.recalcularHorarios(manager, guardada);

      await this.registrar(manager, actor, antes, guardada);
      return aPelicula(guardada);
    });
  }

  // Del DTO a la entidad, con lo que hay que controlar contra la base
  private async preparar(manager: EntityManager, dto: PeliculaDto, imagenActual?: string) {
    if ((dto.dias_preventa > 0) !== (dto.precio_preventa > 0)) {
      throw new BadRequestException({ mensaje: 'La preventa necesita los días y el precio', campo: 'precio_preventa' });
    }
    // La que ya tenía se acepta aunque no esté en la galería
    if (dto.imagen_url !== imagenActual) await this.imagenes.exigirAprobada(manager, dto.imagen_url);
    return {
      nombre: dto.nombre,
      sinopsis: dto.sinopsis,
      imagenUrl: dto.imagen_url,
      duracionMinutos: dto.duracion_minutos,
      restriccionEdad: dto.restriccion_edad,
      fechaEstreno: dto.fecha_estreno,
      precioPreventa: dto.precio_preventa,
      diasPreventa: dto.dias_preventa,
      activa: dto.activa,
      destacada: dto.destacada,
      generos: await this.buscarGeneros(manager, dto.genero_ids),
    };
  }

  private async buscarGeneros(manager: EntityManager, ids: number[]): Promise<GeneroEntidad[]> {
    const generos = await manager.find(GeneroEntidad, { where: { id: In(ids) }, order: { nombre: 'ASC' } });
    if (generos.length !== ids.length) throw new BadRequestException({ mensaje: 'Algún género no existe', campo: 'genero_ids' });
    return generos;
  }

  // Si cambia la duración, cambia hasta cuándo ocupa la sala cada función que falta dar. Si alguna se pisa con la siguiente,
  // no se guarda nada y se dice cuál es.
  private async recalcularHorarios(manager: EntityManager, pelicula: PeliculaEntidad): Promise<void> {
    const funciones = await bloquearFunciones(manager, { peliculaId: pelicula.id, activa: true, inicio: MoreThan(new Date()) });

    for (const f of funciones) {
      const finBloqueo = calcularFinBloqueo(f.inicio, pelicula.duracionMinutos);
      const pisada = await manager.getRepository(FuncionEntidad).findOne({
        where: { salaId: f.salaId, activa: true, inicio: MoreThan(f.inicio) },
        order: { inicio: 'ASC' },
      });
      if (pisada && pisada.inicio < finBloqueo) {
        throw new ConflictException({
          mensaje:
            `Con esa duración, la función del ${momentoLegible(f.inicio)} en la sala ${f.sala.numero} se superpone con la ` +
            `siguiente (${momentoLegible(pisada.inicio)}). Cambiá o cancelá alguna primero.`,
          campo: 'duracion_minutos',
        });
      }
      await manager.update(FuncionEntidad, f.id, { finBloqueo });
    }
  }

  private registrar(manager: EntityManager, actor: Actor, antes: FotoLog | null, pelicula: PeliculaEntidad): Promise<void> {
    const nombre = `la película "${pelicula.nombre}"`;
    return this.log.registrarCambio(
      { actor, entidad: 'pelicula', entidadId: pelicula.id, nombre, antes, despues: foto(pelicula) },
      manager,
    );
  }
}

// Funciones activas y por venir que quedarían antes de un estreno
function antesDelEstreno(peliculaId: string, estreno: string): FindOptionsWhere<FuncionEntidad> {
  return { peliculaId, activa: true, inicio: And(MoreThan(new Date()), LessThan(momentoAr(estreno, '00:00'))) };
}

function aPelicula(p: PeliculaEntidad): Pelicula {
  return {
    id: p.id,
    nombre: p.nombre,
    sinopsis: p.sinopsis,
    imagen_url: p.imagenUrl,
    duracion_minutos: p.duracionMinutos,
    restriccion_edad: p.restriccionEdad,
    fecha_estreno: p.fechaEstreno,
    precio_preventa: p.precioPreventa,
    dias_preventa: p.diasPreventa,
    activa: p.activa,
    destacada: p.destacada,
    created_at: p.createdAt.toISOString(),
    generos: p.generos.map(({ id, nombre }) => ({ id, nombre })),
  };
}

function foto(pelicula: PeliculaEntidad): FotoLog {
  const { id: _id, created_at: _creada, generos, ...datos } = aPelicula(pelicula);
  return { ...datos, generos: generos.map((g) => g.nombre).join(', ') };
}
