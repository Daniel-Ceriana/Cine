import { randomUUID } from 'node:crypto';
import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import type { Funcion, OcupacionButaca, ResumenCancelacion } from '@picture-house/compartido';
import { DataSource, EntityManager, FindOptionsWhere, In, MoreThan, Repository } from 'typeorm';
import type { UsuarioSesion } from '../auth/usuario-sesion.js';
import { emailPara } from '../comun/email-tapado.js';
import { fechaLegible, momentoAr, momentoLegible, partesAr } from '../comun/fechas-ar.js';
import { CancelacionesService } from '../compras/cancelaciones.service.js';
import { CompraButaca } from '../compras/compra-butaca.entity.js';
import { Compra } from '../compras/compra.entity.js';
import { Actor, diferencias, FotoLog, FuncionLog, LogService } from '../log/log.service.js';
import { PeliculaEntidad } from '../peliculas/pelicula.entity.js';
import { SalaEntidad } from '../salas/sala.entity.js';
import { bloquearFunciones, bloquearSalas } from './bloqueos.js';
import { CrearFuncionesDto, ModificarFuncionesDto } from './dto/funciones.dto.js';
import { FuncionEntidad } from './funcion.entity.js';
import { aFuncion } from './funcion.json.js';
import { calcularFinBloqueo } from './horarios.js';

const RELACIONES = { pelicula: true, sala: true } as const;

@Injectable()
export class FuncionesService {
  constructor(
    @InjectRepository(FuncionEntidad) private readonly funciones: Repository<FuncionEntidad>,
    @InjectRepository(CompraButaca) private readonly butacas: Repository<CompraButaca>,
    private readonly dataSource: DataSource,
    private readonly cancelaciones: CancelacionesService,
    private readonly log: LogService,
  ) {}

  // ---------------------------------------------------------------- lectura

  // Lo que ve el público: activas, por venir y de películas activas
  proximas(peliculaId?: string): Promise<Funcion[]> {
    return this.listar({ ...this.publicas(), ...(peliculaId && { peliculaId }) });
  }

  async publica(id: string): Promise<Funcion> {
    const [funcion] = await this.listar({ id, activa: true, pelicula: { activa: true } });
    if (!funcion) throw new NotFoundException({ mensaje: 'La función no existe o fue cancelada' });
    return funcion;
  }

  // Lo que ve el admin: también las canceladas y las que ya pasaron
  todas(peliculaId?: string): Promise<Funcion[]> {
    return this.listar(peliculaId ? { peliculaId } : {});
  }

  async una(id: string): Promise<Funcion> {
    const [funcion] = await this.listar({ id });
    if (!funcion) throw new NotFoundException({ mensaje: 'La función no existe' });
    return funcion;
  }

  // Butacas vendidas, o reservadas con la reserva todavía vigente, con los datos de la compra
  async ocupacion(funcionId: string, actor: UsuarioSesion): Promise<OcupacionButaca[]> {
    const filas = await this.butacas.find({
      where: [
        { funcionId, estado: 'vendida' },
        { funcionId, estado: 'reservada', compra: { expiraAt: MoreThan(new Date()) } }, // la lista es un "o"
      ],
      relations: { compra: true },
    });
    return filas.map(({ compra: c, ...b }) => ({
      id: b.id,
      compra_id: b.compraId,
      funcion_id: b.funcionId,
      butaca_codigo: b.butacaCodigo,
      precio: b.precio,
      con_puntos: b.conPuntos,
      estado: b.estado as 'reservada' | 'vendida',
      reservada_hasta: b.estado === 'vendida' ? null : c.expiraAt.toISOString(),
      compras: {
        nombre: c.nombre,
        email: c.email && emailPara(actor, c.email),
        estado: c.estado as 'pendiente' | 'pagada',
        total: c.total,
        candy_subtotal: c.candySubtotal,
        candy_descuento: c.candyDescuento,
        usuario_id: c.usuarioId,
        pagada_at: c.pagadaAt?.toISOString() ?? null,
        created_at: c.createdAt.toISOString(),
      },
    }));
  }

  private publicas(): FindOptionsWhere<FuncionEntidad> {
    return { activa: true, inicio: MoreThan(new Date()), pelicula: { activa: true } };
  }

  private async listar(where: FindOptionsWhere<FuncionEntidad>): Promise<Funcion[]> {
    return (await this.funciones.find({ where, relations: RELACIONES, order: { inicio: 'ASC' } })).map(aFuncion);
  }

  // ---------------------------------------------------------------- cancelar

  async resumenCancelacion(ids: string[], actor: UsuarioSesion): Promise<ResumenCancelacion> {
    const funciones = await this.funciones.find({
      where: { id: In(ids), activa: true, inicio: MoreThan(new Date()) },
      relations: RELACIONES,
    });
    return this.cancelaciones.resumen(funciones, actor);
  }

  // No se borra: queda activa = false, para conservar el historial
  cancelar(id: string, actor: UsuarioSesion): Promise<ResumenCancelacion> {
    return this.dataSource.transaction(async (manager) => {
      // Si dos admin la cancelan a la vez, el segundo espera acá y después la encuentra ya cancelada: no se devuelve dos veces
      const [funcion] = await bloquearFunciones(manager, { id });
      this.exigirModificable(funcion);
      return this.cancelaciones.cancelarFunciones(manager, [funcion], actor);
    });
  }

  // ---------------------------------------------------------------- crear

  // Una función por cada día y horario. Todo o nada: si alguna no tiene sala no se crea ninguna, y el error dice cuáles.
  // Cada horario es una serie: "esta y las siguientes" modifica, por ejemplo, todas las de las 19:30.
  crear(dto: CrearFuncionesDto, actor: Actor): Promise<number> {
    return this.dataSource.transaction(async (manager) => {
      const pelicula = await this.bloquearPelicula(manager, dto.pelicula_id);
      if (!pelicula.activa) throw new ConflictException({ mensaje: `"${pelicula.nombre}" está inactiva: activala primero` });
      const salas = await this.salasDelFormato(manager, dto);

      const items: FuncionLog[] = [];
      const sinSala: Date[] = [];
      for (const hora of [...dto.horas].sort()) {
        const serieId = randomUUID();
        for (const fecha of [...dto.fechas].sort()) {
          const inicio = momentoAr(fecha, hora);
          this.validarContraPelicula(pelicula, inicio, dto.con_preventa);

          const datos = this.datos(dto, pelicula, inicio);
          const sala = await this.buscarSalaLibre(manager, salas, datos);
          if (!sala) {
            sinSala.push(inicio);
            continue;
          }
          await manager.insert(FuncionEntidad, { ...datos, salaId: sala.id, serieId });
          items.push({
            inicio: inicio.toISOString(),
            sala: sala.numero,
            idioma: dto.idioma,
            precio_base: dto.precio_base,
            con_preventa: dto.con_preventa,
          });
        }
      }

      // Lanzar un error adentro de transaction() deshace todo lo insertado
      this.exigirSalas(dto, sinSala, 'No se creó ninguna función.');
      await this.log.registrarFunciones(
        { actor, accion: 'crear', peliculaId: pelicula.id, pelicula: pelicula.nombre, items },
        manager,
      );
      return items.length;
    });
  }

  // ---------------------------------------------------------------- modificar

  // Una función, o esa y las siguientes de su serie. En el segundo caso: los días que ya no están se cancelan (con
  // compensación), los que siguen se actualizan y los nuevos se crean. Todo o nada.
  modificar(id: string, dto: ModificarFuncionesDto, actor: UsuarioSesion): Promise<number> {
    return this.dataSource.transaction(async (manager) => {
      const pelicula = await this.bloquearPelicula(manager, dto.pelicula_id);
      const salas = await this.salasDelFormato(manager, dto);

      const [base] = await bloquearFunciones(manager, { id });
      this.exigirModificable(base);
      if (!pelicula.activa && pelicula.id !== base.peliculaId) {
        throw new ConflictException({ mensaje: `"${pelicula.nombre}" está inactiva: activala primero` });
      }

      const enSerie = dto.alcance === 'siguientes' && base.serieId !== null;
      if (!enSerie && dto.fechas.length > 1) {
        throw new BadRequestException({ mensaje: 'Para cambiar una sola función hay que elegir un solo día', campo: 'fechas' });
      }

      const { fecha: fechaBase, hora: horaBase } = partesAr(base.inicio);
      const actuales = enSerie ? await this.desdeEnLaSerie(manager, base, fechaBase) : [base];
      if (enSerie && dto.fechas.some((f) => f < fechaBase)) {
        const mensaje = 'No se pueden elegir fechas anteriores a la función que se está modificando';
        throw new BadRequestException({ mensaje, campo: 'fechas' });
      }

      const quitadas = enSerie ? actuales.filter((f) => !dto.fechas.includes(partesAr(f.inicio).fecha)) : [];
      await this.cancelaciones.cancelarFunciones(manager, quitadas, actor);

      const conVentas = await this.conVentasOReservas(manager, actuales);
      const modificadas: FuncionLog[] = [];
      const creadas: FuncionLog[] = [];
      const sinSala: Date[] = [];

      // Si la serie pasa a un horario más tarde se empieza por el último día (y al revés): así cada función se corre a un
      // lugar que la de al lado ya dejó libre
      const fechas = [...dto.fechas].sort();
      if (dto.hora > horaBase) fechas.reverse();

      for (const fecha of fechas) {
        const inicio = momentoAr(fecha, dto.hora);
        const existente = enSerie ? actuales.find((f) => partesAr(f.inicio).fecha === fecha) : base;
        this.validarContraPelicula(pelicula, inicio, dto.con_preventa);
        if (existente && conVentas.has(existente.id)) this.validarCambioConVentas(existente, dto, inicio);

        const datos = this.datos(dto, pelicula, inicio);
        const sala = await this.buscarSalaLibre(manager, salas, datos, existente);
        if (!sala) {
          sinSala.push(inicio);
        } else if (existente) {
          await manager.update(FuncionEntidad, existente.id, { ...datos, salaId: sala.id });
          const cambios = diferencias(foto(existente), foto({ ...datos, sala, pelicula }));
          if (Object.keys(cambios).length > 0) modificadas.push({ inicio: inicio.toISOString(), cambios });
        } else {
          await manager.insert(FuncionEntidad, { ...datos, salaId: sala.id, serieId: base.serieId });
          creadas.push({
            inicio: inicio.toISOString(),
            sala: sala.numero,
            idioma: dto.idioma,
            precio_base: dto.precio_base,
            con_preventa: dto.con_preventa,
          });
        }
      }

      this.exigirSalas(dto, sinSala, 'No se guardó ningún cambio.');
      const comun = { actor, peliculaId: pelicula.id, pelicula: pelicula.nombre };
      await this.log.registrarFunciones({ ...comun, accion: 'modificar', items: modificadas }, manager);
      await this.log.registrarFunciones({ ...comun, accion: 'crear', items: creadas }, manager);
      return fechas.length;
    });
  }

  private async desdeEnLaSerie(manager: EntityManager, base: FuncionEntidad, fechaBase: string): Promise<FuncionEntidad[]> {
    return bloquearFunciones(manager, {
      serieId: base.serieId!,
      activa: true,
      inicio: MoreThan(new Date(Math.max(Date.now(), momentoAr(fechaBase, '00:00').getTime() - 1))),
    });
  }

  // ---------------------------------------------------------------- piezas comunes

  // FOR SHARE: varias altas de funciones pueden leer la película a la vez, pero nadie le puede cambiar el estreno ni la
  // duración hasta que terminen
  private async bloquearPelicula(manager: EntityManager, id: string): Promise<PeliculaEntidad> {
    const pelicula = await manager.getRepository(PeliculaEntidad).findOne({ where: { id }, lock: { mode: 'pessimistic_read' } });
    if (!pelicula) throw new NotFoundException({ mensaje: 'La película no existe', campo: 'pelicula_id' });
    return pelicula;
  }

  private async salasDelFormato(manager: EntityManager, { formato }: CrearFuncionesDto | ModificarFuncionesDto) {
    const salas = await bloquearSalas(manager, formato);
    if (salas.length === 0) throw new ConflictException({ mensaje: `No hay salas activas de formato ${formato}`, campo: 'formato' });
    return salas;
  }

  private datos(dto: CrearFuncionesDto | ModificarFuncionesDto, pelicula: PeliculaEntidad, inicio: Date) {
    return {
      peliculaId: pelicula.id,
      inicio,
      finBloqueo: calcularFinBloqueo(inicio, pelicula.duracionMinutos),
      idioma: dto.idioma,
      precioBase: dto.precio_base,
      conPreventa: dto.con_preventa,
    };
  }

  // La primera sala libre en ese horario; si la función ya tiene una que sirve, se prefiere esa.
  // Se busca ANTES de guardar porque en Postgres un error (por ejemplo, el de la restricción funciones_sin_solapamiento) anula
  // toda la transacción y no se podría probar con otra sala. La restricción queda como última garantía.
  private async buscarSalaLibre(
    manager: EntityManager,
    salas: SalaEntidad[],
    { inicio, finBloqueo }: { inicio: Date; finBloqueo: Date },
    actual?: FuncionEntidad,
  ): Promise<SalaEntidad | undefined> {
    const consulta = manager
      .createQueryBuilder(FuncionEntidad, 'f')
      .select('distinct f.salaId', 'sala_id')
      .where('f.activa and f.salaId in (:...ids)', { ids: salas.map((s) => s.id) })
      .andWhere('f.inicio < :finBloqueo and f.finBloqueo > :inicio', { inicio, finBloqueo }); // dos horarios se pisan
    if (actual) consulta.andWhere('f.id <> :actual', { actual: actual.id });

    const ocupadas = new Set((await consulta.getRawMany<{ sala_id: string }>()).map((o) => o.sala_id));
    const libres = salas.filter((s) => !ocupadas.has(s.id));
    return libres.find((s) => s.id === actual?.salaId) ?? libres[0];
  }

  private exigirSalas({ formato }: { formato: string }, sinSala: Date[], consecuencia: string): void {
    if (sinSala.length === 0) return;
    const cuales = sinSala.sort((a, b) => a.getTime() - b.getTime()).map(momentoLegible).join(', ');
    throw new ConflictException({ mensaje: `No hay sala ${formato} libre para: ${cuales}. ${consecuencia}` });
  }

  private exigirModificable(funcion: FuncionEntidad | undefined): void {
    if (!funcion) throw new NotFoundException({ mensaje: 'La función no existe' });
    if (!funcion.activa) throw new ConflictException({ mensaje: 'La función ya estaba cancelada' });
    if (funcion.inicio <= new Date()) throw new ConflictException({ mensaje: 'La función ya comenzó' });
  }

  private validarContraPelicula(pelicula: PeliculaEntidad, inicio: Date, conPreventa: boolean): void {
    if (inicio <= new Date()) {
      throw new BadRequestException({ mensaje: `El horario del ${momentoLegible(inicio)} ya pasó` });
    }
    // El día de la función se mira en hora argentina: a las 21:30, en UTC ya es el día siguiente
    if (partesAr(inicio).fecha < pelicula.fechaEstreno) {
      throw new BadRequestException({
        mensaje: `La función del ${momentoLegible(inicio)} es anterior al estreno de "${pelicula.nombre}" (${fechaLegible(pelicula.fechaEstreno)})`,
      });
    }
    if (conPreventa && (pelicula.diasPreventa <= 0 || pelicula.precioPreventa <= 0)) {
      throw new BadRequestException({
        mensaje: `"${pelicula.nombre}" no tiene preventa configurada: cargá los días y el precio en la película`,
        campo: 'con_preventa',
      });
    }
  }

  // Funciones con entradas vendidas o con alguien pagando en este momento
  // (la reserva bloquea la función con FOR SHARE antes de insertar: no se puede colar entre este control y el guardado)
  private async conVentasOReservas(manager: EntityManager, funciones: FuncionEntidad[]): Promise<Set<string>> {
    const funcionId = In(funciones.map((f) => f.id));
    const compras = await manager.getRepository(Compra).find({
      select: { id: true, funcionId: true },
      where: [
        { funcionId, estado: 'pagada' },
        { funcionId, estado: 'pendiente', expiraAt: MoreThan(new Date()) },
      ],
    });
    return new Set(compras.map((c) => c.funcionId));
  }

  // Quien compró, compró esa película, ese día y a esa hora. El precio y la preventa sí cambian: valen para las próximas ventas.
  private validarCambioConVentas(f: FuncionEntidad, dto: ModificarFuncionesDto, inicio: Date): void {
    const igual =
      inicio.getTime() === f.inicio.getTime() &&
      dto.pelicula_id === f.peliculaId &&
      dto.idioma === f.idioma &&
      dto.formato === f.sala.formato;
    if (igual) return;
    throw new ConflictException({
      mensaje:
        `La función del ${momentoLegible(f.inicio)} ya tiene entradas vendidas o alguien está pagando: no se puede cambiar el día, ` +
        'la hora, la película, el formato ni el idioma. Cancelala y creá otra.',
    });
  }
}

// Cómo se ve una función en el log: la película y la sala con su nombre y número, no con el id
function foto(f: Pick<FuncionEntidad, 'inicio' | 'idioma' | 'precioBase' | 'conPreventa' | 'pelicula' | 'sala'>): FotoLog {
  return {
    pelicula: f.pelicula.nombre,
    inicio: f.inicio.toISOString(),
    sala: f.sala.numero,
    idioma: f.idioma,
    precio_base: f.precioBase,
    con_preventa: f.conPreventa,
  };
}
