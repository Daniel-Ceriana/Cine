import { Component, computed, effect, ElementRef, inject, OnDestroy, OnInit, signal, untracked, viewChild } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { map } from 'rxjs';
import { ConfirmarSalida } from '../../../guards/salida-guard';
import { ComboConItems } from '../../../modelos/combo-model';
import { PasoCompra } from '../../../modelos/compra-model';
import { FuncionConRelaciones } from '../../../modelos/funcion-model';
import { CategoriaConProductos } from '../../../modelos/producto-model';
import { DiaArPipe, HoraArPipe } from '../../../pipes/comunes/fechas-ar.pipes';
import { PesosPipe } from '../../../pipes/comunes/pesos.pipe';
import { IdiomaFuncionPipe } from '../../../pipes/funcion/idioma-funcion.pipe';
import { RestriccionEdadPipe } from '../../../pipes/pelicula/restriccion-edad.pipe';
import { PuntosPipe } from '../../../pipes/puntos/puntos.pipes';
import { FormatoSalaPipe } from '../../../pipes/sala/sala.pipes';
import { ComboService } from '../../../services/combo-service';
import { CompraEnCurso } from '../../../services/compra-en-curso';
import { ConfiguracionService } from '../../../services/configuracion-service';
import { FuncionService } from '../../../services/funcion-service';
import { MapaEnVivo } from '../../../services/mapa-en-vivo';
import { ProductoService } from '../../../services/producto-service';
import { PromocionService } from '../../../services/promocion-service';
import { minutosYSegundos } from '../../../utilidades/compra';
import { diaSemana, partesAr } from '../../../utilidades/fechas-ar';
import { precioVigente } from '../../../utilidades/precio-funcion';
import { MapaButacas } from '../../compartido/mapa-butacas/mapa-butacas';
import { EntradaLista } from './entrada-lista/entrada-lista';
import { PasoCandy } from './paso-candy/paso-candy';
import { PasoPago } from './paso-pago/paso-pago';
import { ResumenCompra } from './resumen-compra/resumen-compra';

const NOMBRES: Record<PasoCompra, string> = { butacas: 'Butacas', candy: 'Candy', pago: 'Pago', entrada: 'Entrada' };

// La compra: Butacas -> Candy -> Pago -> Entrada. El paso es parte de la dirección, así "Atrás" del navegador vuelve un paso y
// recargar queda en el mismo. Esta pantalla decide qué se ve y cuándo se avanza; los datos y los pedidos están en CompraEnCurso.
@Component({
  selector: 'app-compra',
  imports: [
    RouterLink,
    MapaButacas,
    PasoCandy,
    PasoPago,
    ResumenCompra,
    EntradaLista,
    PesosPipe,
    PuntosPipe,
    DiaArPipe,
    HoraArPipe,
    FormatoSalaPipe,
    IdiomaFuncionPipe,
    RestriccionEdadPipe,
  ],
  // Una instancia nueva cada vez que se entra a la pantalla. Los componentes de los pasos reciben esta misma.
  providers: [MapaEnVivo, CompraEnCurso],
  styleUrl: './compra.css',
  templateUrl: './compra.html',
})
export class Compra implements OnInit, OnDestroy, ConfirmarSalida {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private funcionService = inject(FuncionService);
  private configuracionService = inject(ConfiguracionService);
  private promocionService = inject(PromocionService);
  private productoService = inject(ProductoService);
  private comboService = inject(ComboService);
  readonly mapa = inject(MapaEnVivo);
  readonly compra = inject(CompraEnCurso);

  private funcionId = this.route.snapshot.paramMap.get('id') ?? '';
  paso = toSignal(this.route.paramMap.pipe(map((p) => p.get('paso') as PasoCompra)), { requireSync: true });

  funcion = signal<FuncionConRelaciones | null>(null);
  hay2x1 = signal(false);
  maxButacas = signal(8);
  maxUnidades = signal(10);
  recargoVip = signal<number | null>(null);
  combos = signal<ComboConItems[]>([]);
  catalogo = signal<CategoriaConProductos[]>([]);
  private cargaCandy: Promise<unknown> = Promise.resolve();

  cargando = signal(true);
  errorCarga = signal('');
  verDetalle = signal(false); // en el celular, el resumen se abre desde la barra
  intentoPagar = signal(false);
  private aIniciarSesion = false; // se va a /login y vuelve: no es abandonar la compra

  private titulo = viewChild<ElementRef<HTMLElement>>('titulo');
  readonly nombres = NOMBRES;

  restriccion = computed(() => this.funcion()?.peliculas.restriccion_edad ?? 0);
  vigencia = computed(() => {
    const f = this.funcion();
    return f ? precioVigente(f) : null;
  });
  hayCandy = computed(() => this.combos().length > 0 || this.catalogo().length > 0);
  // Si no hay nada a la venta en el candy, ese paso no existe
  pasos = computed<PasoCompra[]>(() => (this.hayCandy() || this.paso() === 'candy' ? ['butacas', 'candy', 'pago'] : ['butacas', 'pago']));
  numeroPaso = computed(() => this.pasos().indexOf(this.paso()));
  tiempo = computed(() => minutosYSegundos(this.compra.segundos()));

  textoSiguiente = computed(() => {
    if (this.compra.procesando()) return this.paso() === 'pago' ? 'Pagando...' : 'Reservando...';
    if (this.paso() === 'pago') return this.compra.calculo()?.a_pagar === 0 ? 'Confirmar' : 'Pagar';
    const { productos, combos } = this.compra.eleccion();
    return this.paso() === 'candy' && productos.length + combos.length === 0 ? 'Seguir sin candy' : 'Continuar';
  });
  bloqueado = computed(
    () =>
      this.compra.procesando() ||
      this.vigencia()?.precio === null ||
      (this.paso() === 'pago' && this.compra.calculando()) ||
      (this.paso() !== 'butacas' && !this.compra.vigente()),
  );

  // Lo que le falta completar a quien compra sin cuenta
  faltantes = computed<string[]>(() => {
    if (this.compra.reserva()?.con_cuenta) return [];
    const { nombre, email, mayor_declarado } = this.compra.datos();
    return [
      ...(nombre.trim() ? [] : ['tu nombre']),
      ...(/^\S+@\S+\.\S+$/.test(email.trim()) ? [] : ['un email válido']),
      ...(this.restriccion() > 0 && !mayor_declarado ? [`la declaración de que tenés ${this.restriccion()} años o más`] : []),
    ];
  });

  constructor() {
    // Cada vez que cambia el paso, también con "Atrás" y "Adelante" del navegador
    effect(() => {
      const paso = this.paso();
      if (this.compra.lista()) untracked(() => this.alCambiarDePaso(paso));
    });
  }

  ngOnInit() {
    this.cargar();
  }

  async cargar() {
    this.cargando.set(true);
    this.errorCarga.set('');
    try {
      await this.compra.iniciar(this.funcionId);
      // La entrada ya pagada trae todos sus datos: se ve aunque la función ya haya empezado
      if (this.compra.pagada() && this.paso() === 'entrada') return;

      const [funcion, reglas, dias] = await Promise.all([
        this.funcionService.getById(this.funcionId),
        this.configuracionService.getTodas(),
        this.promocionService.getDias().catch(() => []), // solo es el cartel: el descuento lo hace la API
        this.mapa.abrir(this.funcionId),
      ]);
      const valor = (clave: string) => reglas.find((r) => r.clave === clave)?.valor;
      this.maxButacas.set(valor('max_butacas_por_compra') ?? 8);
      this.maxUnidades.set(valor('max_unidades_candy') ?? 10);
      this.recargoVip.set(valor('recargo_vip') ?? null);
      const dia = diaSemana(partesAr(funcion.inicio).fecha);
      this.hay2x1.set(dias.some((d) => d.activa && d.dia_semana === dia));
      this.funcion.set(funcion);

      // El candy no es imprescindible: si falla, la compra sigue sin ese paso
      this.cargaCandy = Promise.all([
        this.comboService.getActivos().then((c) => this.combos.set(c)),
        this.productoService.getCatalogoActivo().then((c) => this.catalogo.set(c)),
      ]).catch(() => {});
    } catch (e: any) {
      this.errorCarga.set(e?.message ?? 'No se pudo cargar la función');
    } finally {
      this.cargando.set(false);
    }
  }

  // ---------------------------------------------------------------- moverse entre pasos

  // Se puede llegar a cualquier paso escribiendo la dirección o con las flechas del navegador: si no corresponde, se corrige
  private alCambiarDePaso(paso: PasoCompra) {
    this.verDetalle.set(false);
    if (this.compra.pagada()) {
      if (paso === 'entrada') return;
      this.compra.limpiar(); // volvió hacia atrás desde la entrada: es otra compra
    }
    const sinReserva = paso !== 'butacas' && !this.compra.reserva();
    if (sinReserva || paso === 'entrada' || !(paso in NOMBRES)) {
      this.ir('butacas', true);
      return;
    }
    if (paso !== 'butacas' && this.compra.vigente()) this.compra.descartarCambioDeButacas();
  }

  async ir(paso: PasoCompra, reemplazar = false) {
    await this.router.navigate(['/comprar', this.funcionId, paso], { replaceUrl: reemplazar });
    window.scrollTo(0, 0);
    // El foco va al título del paso nuevo: quien usa lector de pantalla se entera de que cambió
    setTimeout(() => this.titulo()?.nativeElement.focus({ preventScroll: true }));
  }

  volver() {
    this.compra.aviso.set(null);
    this.ir(this.pasos()[this.numeroPaso() - 1]);
  }

  async siguiente() {
    if (this.paso() === 'butacas') return this.confirmarButacas();
    if (this.paso() === 'candy') {
      this.compra.aviso.set(null);
      return this.ir('pago');
    }

    this.intentoPagar.set(true);
    if (this.faltantes().length > 0) return this.mostrarAviso();
    if (await this.compra.pagar()) return this.ir('entrada', true);
    this.mostrarAviso();
  }

  private async confirmarButacas() {
    if (this.compra.butacas().length === 0) {
      this.compra.avisar('mal', 'Elegí al menos una butaca en el mapa.');
      return this.mostrarAviso();
    }
    if (!(await this.compra.reservar())) return this.mostrarAviso();
    await this.cargaCandy;
    this.ir(this.hayCandy() ? 'candy' : 'pago');
  }

  // La reserva venció en el candy o en el pago: se vuelven a tomar las mismas butacas y se sigue en el mismo lugar
  async reservarDeNuevo() {
    if (await this.compra.reservar()) {
      this.compra.avisar('bien', 'Listo, tus butacas están reservadas otra vez.');
    } else if (this.compra.butacasCambiadas()) {
      this.ir('butacas'); // le ganaron alguna: tiene que elegir otra
    }
  }

  private mostrarAviso() {
    window.scrollTo(0, 0);
  }

  // ---------------------------------------------------------------- mapa

  alTocarButaca(codigo: string) {
    if (this.compra.procesando() || this.vigencia()?.precio === null) return;
    this.compra.aviso.set(null);
    const elegidas = this.compra.butacas();
    const mias = this.compra.vigente() ? this.compra.reserva()!.butacas : [];

    if (elegidas.includes(codigo)) return this.compra.alternarButaca(codigo);
    if (!mias.includes(codigo) && this.mapa.ocupadas().some((o) => o.codigo === codigo)) {
      return this.compra.avisar('info', `La butaca ${codigo} no está disponible.`);
    }
    if (elegidas.length >= this.maxButacas()) {
      return this.compra.avisar('info', `Podés elegir hasta ${this.maxButacas()} butacas por compra.`);
    }
    this.compra.alternarButaca(codigo);
  }

  // ---------------------------------------------------------------- irse

  // canDeactivate: si hay butacas reservadas sin pagar, se pide confirmación antes de salir
  puedeSalir(): boolean {
    if (this.aIniciarSesion || !this.compra.vigente()) return true;
    return confirm('Tenés butacas reservadas sin pagar. Si salís, se liberan. ¿Querés salir igual?');
  }

  ngOnDestroy() {
    if (this.aIniciarSesion) return;
    if (this.compra.vigente()) this.compra.soltar();
    else if (this.compra.pagada()) this.compra.limpiar();
  }

  // Todo queda guardado en la pestaña: al volver, la reserva pasa a la cuenta con lo que ya se había elegido
  async irACuenta(ruta: '/login' | '/register') {
    this.aIniciarSesion = true;
    this.aIniciarSesion = await this.router.navigate([ruta], { queryParams: { volver: `/comprar/${this.funcionId}/pago` } });
  }

  async cancelar() {
    if (!confirm('¿Cancelar la compra? Se liberan tus butacas y se borra lo que elegiste.')) return;
    await this.compra.soltar();
    this.otraCompra();
  }

  otraCompra() {
    this.compra.limpiar();
    this.intentoPagar.set(false);
    // Desde la entrada recargada no se habían traído la función ni el mapa
    if (!this.funcion()) this.cargar();
    this.ir('butacas', true);
  }
}
