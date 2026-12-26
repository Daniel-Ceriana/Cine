import { computed, DestroyRef, effect, inject, Service, signal, untracked } from '@angular/core';
import { ErrorApi } from '../interceptores/error-api';
import { CalculoCompra, DatosComprador, EleccionCompra, Reserva } from '../modelos/compra-model';
import { mismasButacas, ordenarButacas } from '../utilidades/compra';
import { Auth } from './auth';
import { MapaEnVivo } from './mapa-en-vivo';
import { ReservaService } from './reserva-service';

const SIN_ELEGIR: EleccionCompra = { productos: [], combos: [], usar_puntos: false, puntos_a_mano: null, usar_credito: false };
const SIN_DATOS: DatosComprador = { nombre: '', email: '', mayor_declarado: false };
const ESPERA_CUENTA_MS = 250;
// Al vencer mi reserva, el mapa puede tardar un instante más en liberar mis butacas: en ese rato no son "de otra persona"
const GRACIA_MS = 3000;

export interface AvisoCompra {
  tipo: 'mal' | 'bien' | 'info';
  texto: string;
}

// Lo que se guarda en la pestaña. Lo elegido (candy, puntos, crédito) no hace falta: está en la reserva, en el servidor.
interface Guardado {
  reservaId: string | null;
  butacas: string[];
  datos: DatosComprador;
}

// Todo lo que se sabe de la compra en curso y lo que se puede hacer con ella. Los componentes de cada paso lo inyectan y
// comparten la misma instancia, que nace y muere con la pantalla (ver `providers` en compra.ts).
@Service({ autoProvided: false })
export class CompraEnCurso {
  private reservaService = inject(ReservaService);
  private mapa = inject(MapaEnVivo);
  private auth = inject(Auth);

  private funcionId = '';

  readonly reserva = signal<Reserva | null>(null);
  readonly butacas = signal<string[]>([]); // las elegidas en el mapa: pueden no ser todavía las de la reserva
  readonly eleccion = signal<EleccionCompra>(SIN_ELEGIR);
  readonly calculo = signal<CalculoCompra | null>(null);
  readonly datos = signal<DatosComprador>(SIN_DATOS);

  readonly lista = signal(false); // ya se sabe si había algo para retomar
  readonly procesando = signal(false);
  readonly calculando = signal(false);
  readonly aviso = signal<AvisoCompra | null>(null);

  // ---- tiempo ----
  private ahora = signal(Date.now());
  private venceEn = signal(0); // con el reloj de este dispositivo: la API manda cuántos segundos faltan, no la hora

  private pendiente = computed(() => {
    const r = this.reserva();
    return r !== null && (r.estado === 'vigente' || r.estado === 'vencida');
  });
  readonly segundos = computed(() => (this.pendiente() ? Math.max(0, Math.ceil((this.venceEn() - this.ahora()) / 1000)) : 0));
  readonly vigente = computed(() => this.pendiente() && this.segundos() > 0);
  readonly vencida = computed(() => this.pendiente() && this.segundos() === 0);
  readonly pagada = computed(() => this.reserva()?.compra ?? null);
  // Se eligieron otras butacas después de reservar: hay que volver a reservar
  readonly butacasCambiadas = computed(() => this.pendiente() && !mismasButacas(this.butacas(), this.reserva()!.butacas));

  constructor() {
    const reloj = setInterval(() => this.ahora.set(Date.now()), 1000);
    inject(DestroyRef).onDestroy(() => {
      clearInterval(reloj);
      clearTimeout(this.espera);
    });

    // Recargar la página no pierde nada: con el id se le vuelve a pedir la reserva a la API
    effect(() => {
      const guardado: Guardado = { reservaId: this.reserva()?.id ?? null, butacas: this.butacas(), datos: this.datos() };
      if (this.lista()) sessionStorage.setItem(this.clave(), JSON.stringify(guardado));
    });

    // Si alguien toma una butaca que yo había elegido, se me quita y se me avisa
    effect(() => {
      const ocupadas = new Set(this.mapa.ocupadas().map((o) => o.codigo));
      // Mientras se reserva, el mapa puede enterarse antes que esta pantalla de que las butacas son mías
      if (this.procesando() || this.pagada()) return;
      const sonMias = this.pendiente() && this.ahora() < this.venceEn() + GRACIA_MS;
      const mias = sonMias ? this.reserva()!.butacas : [];
      const perdidas = this.butacas().filter((c) => ocupadas.has(c) && !mias.includes(c));
      if (perdidas.length > 0) untracked(() => this.perder(perdidas));
    });
  }

  // ---------------------------------------------------------------- empezar y terminar

  // Retoma lo que hubiera guardado en la pestaña. Falla solo si no se pudo preguntar (sin conexión): lo guardado sigue ahí.
  async iniciar(funcionId: string): Promise<void> {
    this.funcionId = funcionId;
    const guardado = this.leer();
    if (guardado) {
      this.datos.set(guardado.datos);
      if (guardado.reservaId) await this.retomar(guardado.reservaId);
      if (!this.pagada()) this.butacas.set(guardado.butacas);
      if (this.butacas().length > 0 && (!this.reserva() || this.butacasCambiadas())) this.pedirCuenta();
    }
    this.lista.set(true);
  }

  private async retomar(id: string): Promise<void> {
    try {
      const reserva = await this.reservaService.ver(id);
      if (reserva.estado === 'cancelada') {
        return this.avisar('mal', 'El cine canceló esta función, así que tu reserva ya no sirve. No se te cobró nada.');
      }
      this.recibir(reserva);
    } catch (e) {
      if (e instanceof ErrorApi && e.estado === 404) return; // ya no existe: se empieza de nuevo con las mismas butacas
      throw e;
    }
    // Volvió de iniciar sesión: la reserva pasa a su cuenta
    if (this.faltaVincular()) {
      await this.hacer(async () => {
        this.recibir(await this.reservaService.pasarAMiCuenta(id));
        const nombre = this.auth.perfil()?.nombre;
        this.avisar('bien', `Hola, ${nombre}. Tu compra sigue como estaba y ya podés usar tus beneficios.`);
      });
    }
  }

  // Abandonar: las butacas quedan libres en el momento. Si el pedido falla no importa, vencen solas.
  async soltar(): Promise<void> {
    const reserva = this.reserva();
    const habiaQueSoltar = this.pendiente();
    this.limpiar();
    if (reserva && habiaQueSoltar) await this.reservaService.soltar(reserva.id).catch(() => {});
  }

  limpiar(): void {
    this.cancelarCuenta();
    this.reserva.set(null);
    this.butacas.set([]);
    this.eleccion.set(SIN_ELEGIR);
    this.calculo.set(null);
    this.datos.set(SIN_DATOS);
    this.aviso.set(null);
    sessionStorage.removeItem(this.clave());
  }

  // ---------------------------------------------------------------- elegir

  // Suma o saca una butaca
  alternarButaca(codigo: string): void {
    this.butacas.update((b) => (b.includes(codigo) ? b.filter((c) => c !== codigo) : ordenarButacas([...b, codigo])));
    this.pedirCuenta();
  }

  // Se fue del mapa sin confirmar el cambio: vuelven a ser las reservadas
  descartarCambioDeButacas(): void {
    if (!this.butacasCambiadas()) return;
    this.butacas.set(this.reserva()!.butacas);
    this.pedirCuenta();
  }

  elegir(cambios: Partial<EleccionCompra>): void {
    this.aviso.set(null);
    this.eleccion.update((e) => ({ ...e, ...cambios }));
    this.pedirCuenta();
  }

  // ---------------------------------------------------------------- la cuenta (la hace siempre la API)

  private espera?: ReturnType<typeof setTimeout>;
  private version = 0; // cuál es el último cambio: la respuesta de uno anterior se ignora
  private enViaje: Promise<void> = Promise.resolve();
  private desactualizada = false; // hay un cambio que la API todavía no tiene

  // Tocar "+" cinco veces no son cinco pedidos: se espera un instante y viaja solo lo último
  private pedirCuenta(): void {
    this.version++;
    this.desactualizada = true;
    this.calculando.set(true);
    clearTimeout(this.espera);
    this.espera = setTimeout(() => this.actualizarCuenta().catch((e) => this.explicar(e)), ESPERA_CUENTA_MS);
  }

  private cancelarCuenta(): void {
    this.version++;
    this.desactualizada = false;
    this.calculando.set(false);
    clearTimeout(this.espera);
  }

  // De a uno y en orden: si dos cambios se cruzaran en el camino, podría quedar guardado el viejo
  private actualizarCuenta(): Promise<void> {
    clearTimeout(this.espera);
    const version = this.version;
    const turno = this.enViaje.then(async () => {
      if (version !== this.version || !this.desactualizada) return;
      try {
        const butacas = this.butacas();
        const reserva = this.reserva();
        if (butacas.length === 0) {
          this.calculo.set(null);
        } else if (reserva && this.pendiente() && !this.butacasCambiadas()) {
          const nueva = await this.reservaService.elegir(reserva.id, this.eleccion());
          if (version === this.version) this.recibir(nueva);
        } else {
          const calculo = await this.reservaService.calcular(this.funcionId, butacas, this.eleccion());
          if (version === this.version) this.calculo.set(calculo);
        }
        if (version === this.version) this.desactualizada = false;
      } finally {
        if (version === this.version) this.calculando.set(false);
      }
    });
    this.enViaje = turno.catch(() => {}); // que falle uno no frena a los que siguen
    return turno;
  }

  // ---------------------------------------------------------------- reservar y pagar. Devuelven si salió bien

  // Reserva lo elegido en el mapa. Si ya era eso lo reservado, no toca nada (ni el tiempo).
  reservar(): Promise<boolean> {
    return this.hacer(async () => {
      const reserva = this.pendiente() ? this.reserva() : null;
      if (reserva && !this.butacasCambiadas()) {
        await this.actualizarCuenta();
        if (this.vigente()) return;
      } else {
        this.cancelarCuenta(); // la cuenta viene con la reserva
      }

      const eleccion = this.eleccion();
      this.recibir(
        reserva
          ? await this.reservaService.cambiarButacas(reserva.id, this.butacas())
          : await this.reservaService.crear(this.funcionId, this.butacas()),
      );
      // Una reserva nueva nace sin nada elegido
      const habiaElegido = eleccion.productos.length + eleccion.combos.length > 0 || eleccion.usar_puntos || eleccion.usar_credito;
      if (!reserva && habiaElegido) this.recibir(await this.reservaService.elegir(this.reserva()!.id, eleccion));
    });
  }

  pagar(): Promise<boolean> {
    return this.hacer(async () => {
      const reserva = this.reserva()!;
      // Lo que se cobra es lo que se está viendo. Si algo todavía no se había guardado, primero se muestra cómo queda.
      if (this.desactualizada || this.faltaVincular()) {
        await this.actualizarCuenta();
        if (this.faltaVincular()) this.recibir(await this.reservaService.pasarAMiCuenta(reserva.id));
        this.avisar('info', 'Actualizamos la cuenta. Revisala y confirmá.');
        return false;
      }

      const comprador = reserva.con_cuenta ? null : this.datos();
      const compra = await this.reservaService.pagar(reserva.id, this.calculo()!.huella, comprador);
      this.reserva.set({ ...reserva, estado: 'pagada', segundos: 0, calculo: null, compra });
      this.auth.refrescarPerfil(); // para que el saldo de puntos y crédito quede al día
      return true;
    });
  }

  // ---------------------------------------------------------------- piezas

  private faltaVincular(): boolean {
    return this.auth.haySesion() && this.pendiente() && !this.reserva()!.con_cuenta;
  }

  private recibir(reserva: Reserva): void {
    this.ahora.set(Date.now());
    this.venceEn.set(Date.now() + reserva.segundos * 1000);
    this.reserva.set(reserva);
    this.butacas.set(reserva.butacas);
    this.eleccion.set(reserva.eleccion);
    this.calculo.set(reserva.calculo);
  }

  private async hacer(tarea: () => Promise<boolean | void>): Promise<boolean> {
    this.aviso.set(null);
    this.procesando.set(true);
    try {
      return (await tarea()) !== false;
    } catch (e) {
      await this.explicar(e);
      return false;
    } finally {
      this.procesando.set(false);
    }
  }

  // Cada error de la compra tiene su salida: nunca se pierde lo elegido
  private async explicar(e: unknown): Promise<void> {
    if (!(e instanceof ErrorApi)) return this.avisar('mal', 'Algo salió mal. Probá de nuevo.');

    if (e.motivo === 'butacas_ocupadas') {
      this.perder(e.butacas ?? []);
      if (!e.butacas?.length) this.avisar('mal', e.message);
      return this.mapa.recargar().catch(() => {});
    }
    if (e.motivo === 'reserva_vencida') return this.venceEn.set(0); // el aviso de vencida aparece solo
    if (e.motivo === 'calculo_cambiado') {
      try {
        this.recibir(await this.reservaService.ver(this.reserva()!.id));
      } catch {
        // si tampoco se pudo leer, queda el aviso: al volver a pagar se intenta de nuevo
      }
    }
    // La reserva dejó de existir (o de ser de quien está mirando): las butacas elegidas quedan, para volver a reservar
    if (e.estado === 404 && this.reserva()) this.reserva.set(null);
    this.avisar('mal', e.message);
  }

  private perder(codigos: string[]): void {
    if (codigos.length === 0) return;
    this.butacas.update((b) => b.filter((c) => !codigos.includes(c)));
    const cuales = codigos.length === 1 ? `la butaca ${codigos[0]}` : `las butacas ${ordenarButacas(codigos).join(', ')}`;
    const resto = this.butacas().length > 0 ? ' Elegí otra: las demás siguen elegidas.' : ' Elegí otra.';
    this.avisar('mal', `Otra persona tomó ${cuales}.${resto}`);
    this.pedirCuenta();
  }

  avisar(tipo: AvisoCompra['tipo'], texto: string): void {
    this.aviso.set({ tipo, texto });
  }

  private clave = () => `compra:${this.funcionId}`;

  private leer(): Guardado | null {
    try {
      return JSON.parse(sessionStorage.getItem(this.clave()) ?? 'null');
    } catch {
      return null;
    }
  }
}
