import { Injectable, NotFoundException, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import type { Rol } from '@picture-house/compartido';
import { Repository } from 'typeorm';
import type { VariablesEntorno } from '../configuracion/variables-entorno.js';
import { Usuario } from '../usuarios/usuario.entity.js';
import { ContrasenasService } from './contrasenas.service.js';
import type { LoginDto } from './dto/login.dto.js';
import type { RegistroDto } from './dto/registro.dto.js';
import { SesionAbierta, SesionesService } from './sesiones.service.js';

// Las tres formas de entrar. Todas terminan igual: abriendo una sesión.
@Injectable()
export class AuthService {
  constructor(
    @InjectRepository(Usuario) private readonly usuarios: Repository<Usuario>,
    private readonly contrasenas: ContrasenasService,
    private readonly sesiones: SesionesService,
    private readonly config: ConfigService<VariablesEntorno, true>,
  ) {}

  async registrar(datos: RegistroDto): Promise<SesionAbierta> {
    // No se busca antes si el email existe: entre la consulta y el insert se podría colar otro registro igual. Lo decide
    // el índice único de la base, y ErroresFilter lo traduce a "Ya hay una cuenta con ese email".
    const usuario = await this.usuarios.save(
      this.usuarios.create({
        email: datos.email,
        passwordHash: await this.contrasenas.hashear(datos.password),
        nombre: datos.nombre,
        apellido: datos.apellido,
        fechaNacimiento: datos.fecha_nacimiento,
        rol: 'cliente', // siempre: el personal lo asigna un admin
        tipo: 'normal',
      }),
    );
    return this.sesiones.abrir(usuario);
  }

  async ingresar({ email, password }: LoginDto): Promise<SesionAbierta> {
    // addSelect: el hash no viene en las consultas comunes (select: false en la entidad), acá se pide a propósito
    const usuario = await this.usuarios
      .createQueryBuilder('u')
      .addSelect('u.passwordHash')
      .where('u.email = :email', { email })
      .getOne();

    // Mismo mensaje si falla el email o la contraseña: no hay que confirmarle a nadie qué emails están registrados
    const coincide = await this.contrasenas.verificar(usuario?.passwordHash, password);
    if (!usuario || !coincide) {
      throw new UnauthorizedException({
        mensaje: 'El email o la contraseña no son correctos. Revisá los datos e intentá de nuevo.',
      });
    }
    return this.sesiones.abrir(usuario);
  }

  // Cuentas demo: se entra eligiendo el rol, sin contraseña
  async accesoRapido(rol: Rol): Promise<SesionAbierta> {
    const habilitado = this.config.get('ACCESO_RAPIDO', { infer: true }) === 'si';
    const usuario = habilitado ? await this.usuarios.findOneBy({ rol, tipo: 'demo' }) : null;
    if (!usuario) throw new NotFoundException({ mensaje: 'El acceso rápido no está disponible' });
    return this.sesiones.abrir(usuario);
  }
}
