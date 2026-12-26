import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import type {
  AccionLog,
  DetalleLog,
  EntidadLog,
  RenglonLog,
  Rol,
  UsuarioLog,
} from '@picture-house/compartido';
import {
  And,
  EntityManager,
  FindOptionsWhere,
  LessThan,
  MoreThanOrEqual,
  Repository,
} from 'typeorm';
import { exigirPeriodo } from '../comun/dto/periodo.dto.js';
import { momentoAr, sumarDias } from '../comun/fechas-ar.js';
import { FiltrosLogDto } from './dto/filtros-log.dto.js';
import { LogActividad } from './log-actividad.entity.js';

// Quién hizo la acción. Sale de la sesión: UsuarioSesion (lo que da @UsuarioActual()) tiene estos campos.
export interface Actor {
  id: string;
  nombre: string; // nombre y apellido, tal como se va a mostrar en el log
  rol: Rol;
}

export interface DatosLog {
  actor: Actor;
  accion: AccionLog;
  entidad: EntidadLog;
  entidadId?: string;
  descripcion: string; // la frase que ve el admin, por ejemplo "Creó la película Dune"
  detalle?: Record<string, unknown>;
}

// Un elemento del catálogo para el log: sus campos con los nombres que se muestran, sin id ni fecha de creación
export type FotoLog = Record<string, unknown>;

export interface DatosCambio {
  actor: Actor;
  entidad: EntidadLog;
  entidadId: string;
  nombre: string; // cómo se nombra en la frase: 'la película "Dune"'
  antes: FotoLog | null; // null = se está creando
  despues: FotoLog | null; // null = se está eliminando
}

// Una función adentro de un renglón que junta varias. Misma forma que ItemFuncionLog en la web
export interface FuncionLog {
  inicio: string;
  sala?: number;
  idioma?: string;
  precio_base?: number;
  con_preventa?: boolean;
  cambios?: ReturnType<typeof diferencias>;
}

export interface DatosLogFunciones {
  actor: Actor;
  accion: 'crear' | 'modificar' | 'cancelar';
  peliculaId: string;
  pelicula: string;
  items: FuncionLog[];
}

// Qué campos cambiaron entre dos fotos: { campo: { antes, despues } }
export function diferencias(
  antes: FotoLog,
  despues: FotoLog,
): Record<string, { antes: unknown; despues: unknown }> {
  const cambios: Record<string, { antes: unknown; despues: unknown }> = {};
  for (const campo of Object.keys(despues)) {
    if (antes[campo] !== despues[campo])
      cambios[campo] = { antes: antes[campo], despues: despues[campo] };
  }
  return cambios;
}

// @Injectable() marca la clase como "provider": Nest crea UNA instancia y se la pasa (inyecta) a quien la pida en su
// constructor. Así los servicios de películas, salas, etc. reciben el LogService sin crearlo ellos.
@Injectable()
export class LogService {
  constructor(
    // El repositorio es el objeto de TypeORM para leer y escribir una tabla (acá, log_actividad)
    @InjectRepository(LogActividad) private readonly repositorio: Repository<LogActividad>,
  ) {}

  // Una página, de lo más nuevo a lo más viejo. El día "hasta" entra completo
  async buscar(filtros: FiltrosLogDto): Promise<RenglonLog[]> {
    exigirPeriodo(filtros);
    const desde = momentoAr(filtros.desde, '00:00');
    const hasta = momentoAr(sumarDias(filtros.hasta, 1), '00:00');
    const where: FindOptionsWhere<LogActividad> = {
      createdAt: And(MoreThanOrEqual(desde), LessThan(hasta)),
    };
    // Los filtros vacíos no se agregan: TypeORM no acepta un undefined en el where, justamente para que un filtro que falta no
    // termine trayendo todo sin que nadie se entere
    if (filtros.usuario_id) where.usuarioId = filtros.usuario_id;
    if (filtros.accion) where.accion = filtros.accion as AccionLog;
    if (filtros.entidad) where.entidad = filtros.entidad as EntidadLog;

    const renglones = await this.repositorio.find({
      where,
      order: { createdAt: 'DESC', id: 'ASC' }, // el id desempata: sin él, dos del mismo momento podrían repetirse entre páginas
      skip: filtros.saltear,
      take: filtros.cantidad,
    });
    return renglones.map((r) => ({
      id: r.id,
      created_at: r.createdAt.toISOString(),
      usuario_id: r.usuarioId,
      usuario_nombre: r.usuarioNombre,
      usuario_rol: r.usuarioRol,
      accion: r.accion,
      entidad: r.entidad,
      entidad_id: r.entidadId,
      descripcion: r.descripcion,
      detalle: r.detalle as DetalleLog | null,
    }));
  }

  // Cada cuenta con actividad una sola vez, con el nombre y el rol de su último renglón (distinct on)
  usuarios(): Promise<UsuarioLog[]> {
    return this.repositorio.query<UsuarioLog[]>(
      `select * from (
         select distinct on (usuario_id) usuario_id, usuario_nombre, usuario_rol
           from log_actividad
          where usuario_id is not null
          order by usuario_id, created_at desc
       ) cuentas
       order by usuario_nombre`,
    );
  }

  // Reemplaza a los 12 triggers de Supabase: cada servicio lo llama después de un cambio del personal.
  // `manager`: si el cambio va dentro de una transacción, se pasa su EntityManager para que el renglón del log quede
  // en la MISMA transacción (si el cambio se deshace, el log también). Sin transacción, se usa el repositorio normal.
  async registrar(datos: DatosLog, manager?: EntityManager): Promise<void> {
    // Misma regla que el script 018: lo que hacen los clientes no entra al log, salvo un cambio de rol (para que se
    // vea si alguien cambió un rol sin ser admin)
    if (datos.actor.rol === 'cliente' && datos.accion !== 'cambiar_rol') {
      return;
    }

    const repositorio = manager ? manager.getRepository(LogActividad) : this.repositorio;
    // create() arma el objeto de la entidad (no toca la base); save() lo inserta
    const renglon = repositorio.create({
      usuarioId: datos.actor.id,
      usuarioNombre: datos.actor.nombre,
      usuarioRol: datos.actor.rol,
      accion: datos.accion,
      entidad: datos.entidad,
      entidadId: datos.entidadId ?? null,
      descripcion: datos.descripcion,
      detalle: datos.detalle ?? null,
    });
    await repositorio.save(renglon);
  }

  // Un cambio en el catálogo. La acción y la frase salen de comparar cómo estaba y cómo quedó (antes lo hacía el trigger
  // log_registrar_cambio). El manager es obligatorio: un cambio del admin y su renglón van siempre en la misma transacción.
  async registrarCambio(
    { antes, despues, nombre, ...resto }: DatosCambio,
    manager: EntityManager,
  ): Promise<void> {
    if (!antes || !despues) {
      const accion = antes ? 'eliminar' : 'crear';
      const descripcion = `${antes ? 'Eliminó' : 'Creó'} ${nombre}`;
      return this.registrar(
        { ...resto, accion, descripcion, detalle: { datos: antes ?? despues } },
        manager,
      );
    }

    const cambios = diferencias(antes, despues);
    const campos = Object.keys(cambios);
    if (campos.length === 0) return; // se guardó sin cambiar nada

    // Si lo único que cambió es activar o desactivar, se cuenta así
    const soloEstado = campos.length === 1 && (campos[0] === 'activa' || campos[0] === 'activo');
    const [accion, verbo] = !soloEstado
      ? (['modificar', 'Modificó'] as const)
      : despues[campos[0]]
        ? (['activar', 'Activó'] as const)
        : (['desactivar', 'Desactivó'] as const);
    await this.registrar(
      { ...resto, accion, descripcion: `${verbo} ${nombre}`, detalle: { cambios } },
      manager,
    );
  }

  // Crear, modificar o cancelar varias funciones es UNA acción del admin: un solo renglón, con la lista adentro
  async registrarFunciones(
    { actor, accion, peliculaId, pelicula, items }: DatosLogFunciones,
    manager: EntityManager,
  ): Promise<void> {
    if (items.length === 0) return;
    const verbo = { crear: 'Creó', modificar: 'Modificó', cancelar: 'Canceló' }[accion];
    const cuantas = items.length === 1 ? '1 función' : `${items.length} funciones`;
    await this.registrar(
      {
        actor,
        accion,
        entidad: 'funcion',
        entidadId: peliculaId,
        descripcion: `${verbo} ${cuantas} de "${pelicula}"`,
        detalle: { funciones: items, cantidad: items.length },
      },
      manager,
    );
  }
}
