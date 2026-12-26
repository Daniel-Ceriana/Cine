import {
  ConflictException,
  Injectable,
  Logger,
  OnApplicationBootstrap,
  OnModuleDestroy,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { EstadoDemo } from '@picture-house/compartido';
import { DataSource, EntityManager, IsNull } from 'typeorm';
import { CuentasInicialesService } from '../auth/cuentas-iniciales.service.js';
import type { VariablesEntorno } from '../configuracion/variables-entorno.js';
import { cargar, vaciar } from '../datos/cargar-datos.js';
import { LIMITES } from '../reglas-venta/limites.js';
import { ReglaVenta } from '../reglas-venta/regla-venta.entity.js';
import { DemoEstado } from './demo-estado.entity.js';
import { diaDemo, proximoReinicio } from './proximo-reinicio.js';

const CADA_MINUTO = 60_000;
const CANDADO = 20261226; // cualquier número sirve, mientras no lo use otro candado

// La demo pública vuelve sola a su versión original. No hay una tarea a hora fija porque Render apaga el servidor cuando nadie
// lo usa: lo que importa es que nadie llegue a VER datos viejos. Por eso se revisa al arrancar, antes de atender el primer
// pedido, y después cada minuto.
@Injectable()
export class DemoService implements OnApplicationBootstrap, OnModuleDestroy {
  private readonly logger = new Logger('Demo');
  private readonly activa: boolean;
  private readonly accesoRapido: boolean;
  private reloj?: NodeJS.Timeout;
  private enCurso: Promise<void> | null = null;

  // Copia en memoria de la fila de la base. Sin ella, revisar cada minuto sería una consulta por minuto, y Neon no podría
  // dormirse mientras la API está despierta.
  private estado: DemoEstado | null = null;

  constructor(
    private readonly dataSource: DataSource,
    private readonly cuentas: CuentasInicialesService,
    config: ConfigService<VariablesEntorno, true>,
  ) {
    this.activa = config.get('MODO_DEMO', { infer: true }) === 'si';
    this.accesoRapido = config.get('ACCESO_RAPIDO', { infer: true }) === 'si';
  }

  // Nest espera a que esto termine para empezar a escuchar pedidos
  async onApplicationBootstrap(): Promise<void> {
    if (!this.activa) return;
    await this.cuentas.asegurar(); // los datos de prueba incluyen compras de las cuentas demo: tienen que existir antes
    this.estado = await this.dataSource.getRepository(DemoEstado).findOneBy({ id: 1 });
    await this.revisar();
    this.reloj = setInterval(() => void this.revisar(), CADA_MINUTO);
  }

  onModuleDestroy(): void {
    clearInterval(this.reloj);
  }

  verEstado(): EstadoDemo {
    return {
      activa: this.activa,
      acceso_rapido: this.accesoRapido,
      reiniciada_at: this.estado?.reiniciadaAt.toISOString() ?? null,
      proximo_reinicio: this.estado && proximoReinicio(this.estado).toISOString(),
    };
  }

  // Cambia cuando cambia algo del estado. Viaja en todas las respuestas (demo.middleware.ts)
  huella(): string | null {
    if (!this.estado) return null;
    return `${this.estado.reiniciadaAt.getTime()}-${proximoReinicio(this.estado).getTime()}`;
  }

  // Si falla no corta nada: la demo sigue con los datos que tenía y se vuelve a probar en un minuto
  async revisar(ahora = new Date()): Promise<void> {
    if (!this.activa || !this.toca(this.estado, ahora)) return;
    try {
      await this.reiniciar(false, ahora);
    } catch (e) {
      this.logger.error(`No se pudo reiniciar la demo: ${(e as Error).message}`);
    }
  }

  async reiniciarAhora(): Promise<EstadoDemo> {
    if (!this.activa)
      throw new ConflictException({ mensaje: 'El modo demo está apagado en este servidor' });
    await this.reiniciar(true, new Date());
    return this.verEstado();
  }

  // Desde el primer cambio corren las 4 horas. Los siguientes no las estiran: si no, con visitas seguidas no llegaría nunca
  async anotarCambio(): Promise<void> {
    if (!this.activa || !this.estado || this.estado.primerCambioAt) return;
    const primerCambioAt = new Date();
    this.estado.primerCambioAt = primerCambioAt; // ya mismo: así el pedido siguiente no lo vuelve a anotar
    try {
      await this.dataSource
        .getRepository(DemoEstado)
        .update({ id: 1, primerCambioAt: IsNull() }, { primerCambioAt });
    } catch (e) {
      this.logger.warn(`No se pudo anotar el cambio: ${(e as Error).message}`);
    }
  }

  private toca(estado: DemoEstado | null, ahora: Date): boolean {
    return !estado || proximoReinicio(estado) <= ahora;
  }

  // Si ya hay un reinicio en marcha, el segundo que lo pide espera al mismo
  private reiniciar(forzar: boolean, ahora: Date): Promise<void> {
    this.enCurso ??= this.hacerReinicio(forzar, ahora).finally(() => (this.enCurso = null));
    return this.enCurso;
  }

  // Todo en una transacción: si algo falla, los datos quedan como estaban. Mientras tanto, los demás pedidos esperan (truncate
  // bloquea las tablas) y nadie ve la demo a medio cargar.
  private async hacerReinicio(forzar: boolean, ahora: Date): Promise<void> {
    const empezo = Date.now();
    this.estado = await this.dataSource.transaction(async (manager) => {
      await manager.query(`set local lock_timeout = '15s'`); // si alguien tiene tomada una tabla, no esperar para siempre
      // Un candado con número que presta Postgres y se suelta solo al terminar. Al publicar, Render tiene un rato dos servidores
      // prendidos: el segundo espera acá, vuelve a mirar la base y ve que ya está hecho.
      await manager.query('select pg_advisory_xact_lock($1)', [CANDADO]);
      const actual = await manager.findOneBy(DemoEstado, { id: 1 });
      if (!forzar && !this.toca(actual, ahora)) return actual;

      await vaciar(manager);
      await this.volverCuentasYReglas(manager);
      await cargar(manager);
      return manager.save(
        manager.create(DemoEstado, {
          id: 1,
          diaDatos: diaDemo(ahora),
          reiniciadaAt: new Date(),
          primerCambioAt: null,
        }),
      );
    });
    this.logger.log(`Demo al día (${Date.now() - empezo} ms)`);
  }

  // Quedan las cuentas demo y la del propietario, con sus sesiones. Las que se registraron se borran: no se guardan datos de nadie
  private async volverCuentasYReglas(manager: EntityManager): Promise<void> {
    await manager.query(`delete from usuarios where tipo = 'normal'`);
    await manager.query('update usuarios set puntos = 0, credito = 0');
    for (const [clave, { inicial }] of Object.entries(LIMITES))
      await manager.update(ReglaVenta, { clave }, { valor: inicial });
  }
}
