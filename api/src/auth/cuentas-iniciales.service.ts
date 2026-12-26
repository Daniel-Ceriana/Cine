import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import type { Rol } from '@picture-house/compartido';
import { Repository } from 'typeorm';
import type { VariablesEntorno } from '../configuracion/variables-entorno.js';
import { Usuario } from '../usuarios/usuario.entity.js';
import { ContrasenasService } from './contrasenas.service.js';
import { Sesion } from './sesion.entity.js';

const CUENTAS_DEMO: { rol: Rol; email: string; nombre: string; apellido: string }[] = [
  { rol: 'cliente', email: 'rapido-cliente@example.com', nombre: 'Cliente', apellido: 'Rápido' },
  { rol: 'empleado_entradas', email: 'rapido-entradas@example.com', nombre: 'Empleado', apellido: 'Entradas' },
  { rol: 'empleado_candy', email: 'rapido-candy@example.com', nombre: 'Empleado', apellido: 'Candy' },
  { rol: 'admin', email: 'rapido-admin@example.com', nombre: 'Admin', apellido: 'Rápido' },
];
const NACIMIENTO = '1990-01-01';

// Deja listas las cuentas que tienen que existir siempre. OnApplicationBootstrap es un "gancho" de Nest: corre una vez,
// con la base conectada y las migraciones aplicadas, antes de aceptar pedidos. Se puede repetir sin duplicar nada.
@Injectable()
export class CuentasInicialesService implements OnApplicationBootstrap {
  private readonly logger = new Logger('CuentasIniciales');

  constructor(
    @InjectRepository(Usuario) private readonly usuarios: Repository<Usuario>,
    @InjectRepository(Sesion) private readonly sesiones: Repository<Sesion>,
    private readonly contrasenas: ContrasenasService,
    private readonly config: ConfigService<VariablesEntorno, true>,
  ) {}

  onApplicationBootstrap(): Promise<void> {
    return this.asegurar();
  }

  async asegurar(): Promise<void> {
    if (this.config.get('ACCESO_RAPIDO', { infer: true }) === 'si') await this.asegurarDemo();
    await this.asegurarPropietario();
  }

  private async asegurarDemo(): Promise<void> {
    for (const cuenta of CUENTAS_DEMO) {
      if (await this.usuarios.existsBy({ rol: cuenta.rol, tipo: 'demo' })) continue;
      const passwordHash = await this.contrasenas.hashearAlAzar();
      await this.guardar(await this.usuarios.findOneBy({ email: cuenta.email }), { ...cuenta, tipo: 'demo', passwordHash });
    }
  }

  // Si se olvida la contraseña: cambiar PROPIETARIO_PASSWORD y reiniciar la API
  private async asegurarPropietario(): Promise<void> {
    const email = this.config.get('PROPIETARIO_EMAIL', { infer: true })?.trim().toLowerCase();
    const password = this.config.get('PROPIETARIO_PASSWORD', { infer: true });
    if (!email || !password) {
      this.logger.warn('Sin PROPIETARIO_EMAIL y PROPIETARIO_PASSWORD: no se crea ni se actualiza el propietario');
      return;
    }

    const actual = await this.usuarios.findOne({
      where: { tipo: 'propietario' },
      select: { id: true, email: true, passwordHash: true },
    });
    if (actual?.email === email && (await this.contrasenas.verificar(actual.passwordHash, password))) return;

    const passwordHash = await this.contrasenas.hashear(password);
    const datos = { email, passwordHash, rol: 'admin', tipo: 'propietario' } as const;
    if (actual) {
      await this.guardar(actual, datos);
    } else {
      await this.guardar(await this.usuarios.findOneBy({ email }), { ...datos, nombre: 'Propietario', apellido: 'Cine' });
    }
    this.logger.log('Cuenta del propietario creada o actualizada');
  }

  // Crea la cuenta o pisa la que ya usa ese email. En ese caso también cambia la contraseña y cierra las sesiones: si
  // alguien se había registrado antes con ese email, no puede quedar adentro de una cuenta con más permisos.
  private async guardar(existente: Usuario | null, datos: Partial<Usuario>): Promise<void> {
    if (!existente) {
      await this.usuarios.insert({ ...datos, fechaNacimiento: NACIMIENTO });
      return;
    }
    await this.usuarios.update(existente.id, datos);
    await this.sesiones.delete({ usuarioId: existente.id });
  }
}
