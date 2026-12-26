import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import type { CuentaPersonal, PerfilPropio, Rol } from '@picture-house/compartido';
import { DataSource, Not, Repository } from 'typeorm';
import type { UsuarioSesion } from '../auth/usuario-sesion.js';
import { emailPara, taparEmail } from '../comun/email-tapado.js';
import { LogService } from '../log/log.service.js';
import { Usuario } from './usuario.entity.js';

// De la entidad (como se guarda) al JSON (como se muestra). Se enumera campo por campo: si mañana se agrega una columna,
// no sale publicada sola.
export function aPerfil(u: Usuario): PerfilPropio {
  return {
    ...aCuenta(u),
    fecha_nacimiento: u.fechaNacimiento,
    puntos: u.puntos,
    credito: u.credito,
    created_at: u.createdAt.toISOString(),
  };
}

function aCuenta({ id, email, nombre, apellido, rol, tipo }: Usuario): CuentaPersonal {
  return { id, email, nombre, apellido, rol, tipo };
}

// La cuenta de otra persona, como la ve quien la pidió
const aCuentaPara = (actor: UsuarioSesion, u: Usuario): CuentaPersonal => ({ ...aCuenta(u), email: emailPara(actor, u.email) });

@Injectable()
export class UsuariosService {
  constructor(
    @InjectRepository(Usuario) private readonly usuarios: Repository<Usuario>,
    private readonly dataSource: DataSource,
    private readonly log: LogService,
  ) {}

  async perfil(id: string): Promise<PerfilPropio> {
    return aPerfil(await this.usuarios.findOneByOrFail({ id }));
  }

  // Todas las cuentas que no son de clientes. El propietario solo se ve a sí mismo: el admin de la demo lo puede usar
  // cualquiera y no tiene por qué conocer su email.
  async personal(actor: UsuarioSesion): Promise<CuentaPersonal[]> {
    const cuentas = await this.usuarios.find({
      where: { rol: Not('cliente'), ...this.sinPropietario(actor) },
      order: { apellido: 'ASC', nombre: 'ASC' },
    });
    return cuentas.map((c) => aCuentaPara(actor, c));
  }

  async buscarPorEmail(email: string, actor: UsuarioSesion): Promise<CuentaPersonal> {
    const cuenta = await this.usuarios.findOneBy({ email, ...this.sinPropietario(actor) });
    if (!cuenta) {
      throw new NotFoundException({
        mensaje: 'No hay ninguna cuenta con ese email. La persona tiene que registrarse primero.',
      });
    }
    return aCuentaPara(actor, cuenta);
  }

  async cambiarRol(id: string, rol: Rol, actor: UsuarioSesion): Promise<CuentaPersonal> {
    if (id === actor.id) {
      throw new BadRequestException({ mensaje: 'No podés cambiar tu propio rol: podrías quedarte sin acceso.' });
    }

    // El cambio y su renglón en el log van en una transacción: o quedan los dos o ninguno
    return this.dataSource.transaction(async (manager) => {
      const usuarios = manager.getRepository(Usuario);
      const cuenta = await usuarios.findOne({
        where: { id, ...this.sinPropietario(actor) },
        lock: { mode: 'pessimistic_write' },
      });
      if (!cuenta) throw new NotFoundException({ mensaje: 'La cuenta no existe' });
      if (cuenta.tipo !== 'normal') {
        throw new ForbiddenException({ mensaje: 'Es una cuenta de la demo: su rol no se puede cambiar.' });
      }
      if (cuenta.rol === rol) return aCuentaPara(actor, cuenta); // nada que cambiar ni que registrar

      const antes = cuenta.rol;
      cuenta.rol = rol;
      await usuarios.save(cuenta);
      await this.log.registrar(
        {
          actor,
          accion: 'cambiar_rol',
          entidad: 'empleado',
          entidadId: cuenta.id,
          descripcion: `Cambió el rol de ${cuenta.nombre} ${cuenta.apellido} (${taparEmail(cuenta.email)})`, // el log lo lee cualquier admin
          detalle: { cambios: { rol: { antes, despues: rol } } },
        },
        manager,
      );
      return aCuentaPara(actor, cuenta);
    });
  }

  private sinPropietario(actor: UsuarioSesion) {
    return actor.tipo === 'propietario' ? {} : { tipo: Not('propietario' as const) };
  }
}
