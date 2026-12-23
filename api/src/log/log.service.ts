import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import type { AccionLog, EntidadLog, Rol } from '@picture-house/compartido';
import { EntityManager, Repository } from 'typeorm';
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

// @Injectable() marca la clase como "provider": Nest crea UNA instancia y se la pasa (inyecta) a quien la pida en su
// constructor. Así los servicios de películas, salas, etc. reciben el LogService sin crearlo ellos.
@Injectable()
export class LogService {
  constructor(
    // El repositorio es el objeto de TypeORM para leer y escribir una tabla (acá, log_actividad)
    @InjectRepository(LogActividad) private readonly repositorio: Repository<LogActividad>,
  ) {}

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
}
