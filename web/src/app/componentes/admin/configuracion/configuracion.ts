import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { ConfirmarSalida, confirmarDescartar } from '../../../guards/salida-guard';
import { Auth } from '../../../services/auth';
import { DemoService } from '../../../services/demo-service';
import { ConfiguracionService } from '../../../services/configuracion-service';

// Cómo se muestra cada valor de la tabla configuracion y qué se acepta
interface Regla {
  clave: string;
  nombre: string;
  unidad: string;
  minimo: number;
  maximo: number;
  entero: boolean;
}

// En el orden en que se muestran
const REGLAS: Regla[] = [
  { clave: 'max_butacas_por_compra', nombre: 'Butacas por compra, como máximo', unidad: 'butacas', minimo: 1, maximo: 20, entero: true },
  { clave: 'max_unidades_candy', nombre: 'Unidades de un mismo producto del candy por compra, como máximo', unidad: 'unidades', minimo: 1, maximo: 50, entero: true },
  { clave: 'recargo_vip', nombre: 'Recargo por butaca VIP', unidad: 'pesos', minimo: 0, maximo: 100_000, entero: false },
  { clave: 'minutos_reserva', nombre: 'Tiempo para pagar antes de que se liberen las butacas', unidad: 'minutos', minimo: 1, maximo: 30, entero: true },
  { clave: 'horas_cancelacion', nombre: 'Una compra se puede cancelar hasta', unidad: 'horas antes de la función', minimo: 0, maximo: 72, entero: true },
];

// El admin cambia las reglas de la venta. La API las lee en cada reserva y cancelación: valen desde que se guardan.
@Component({
  selector: 'app-configuracion',
  styleUrls: ['../estilosAdmin/lista-admin.css', './configuracion.css'],
  templateUrl: './configuracion.html',
})
export class Configuracion implements OnInit, ConfirmarSalida {
  private configuracionService = inject(ConfiguracionService);
  private auth = inject(Auth);
  private demo = inject(DemoService);

  // Los valores por clave: lo que está en la base y lo que se está escribiendo (null = campo vacío)
  private guardados = signal<Record<string, number>>({});
  valores = signal<Record<string, number | null>>({});

  cargando = signal(true);
  guardando = signal(false);
  errorMsg = signal('');
  okMsg = signal('');

  // Lo controla la API; acá solo se decide si se muestra
  puedeReiniciar = computed(() => this.demo.activa() && this.auth.perfil()?.tipo === 'propietario');
  reiniciando = signal(false);

  // Solo las reglas que existen en la base
  reglas = computed(() => REGLAS.filter((r) => r.clave in this.guardados()));
  private cambiadas = computed(() => this.reglas().filter((r) => this.valores()[r.clave] !== this.guardados()[r.clave]));
  hayCambios = computed(() => this.cambiadas().length > 0);
  hayErrores = computed(() => this.reglas().some((r) => this.errorDe(r) !== ''));

  async ngOnInit() {
    try {
      const todas = await this.configuracionService.getTodas();
      const porClave = Object.fromEntries(todas.map((c) => [c.clave, Number(c.valor)]));
      this.guardados.set(porClave);
      this.valores.set(porClave);
    } catch (e: any) {
      this.errorMsg.set(e?.message ?? 'No se pudieron cargar las opciones');
    } finally {
      this.cargando.set(false);
    }
  }

  // Si sale bien no hace falta decir nada acá: aparece el aviso general de que la demo se reinició
  async reiniciarDemo() {
    if (!confirm('¿Volver la demo a su versión original?\n\nSe borran las compras, los cambios y las cuentas registradas.')) return;
    this.errorMsg.set('');
    this.reiniciando.set(true);
    try {
      await this.demo.reiniciar();
    } catch (e: any) {
      this.errorMsg.set(e?.message ?? 'No se pudo reiniciar la demo');
    } finally {
      this.reiniciando.set(false);
    }
  }

  // canDeactivate: avisa si hay algo escrito sin guardar
  puedeSalir(): boolean {
    return confirmarDescartar(this.hayCambios());
  }

  escribir(clave: string, texto: string) {
    this.okMsg.set('');
    this.valores.update((v) => ({ ...v, [clave]: texto === '' ? null : Number(texto) }));
  }

  // Por qué no sirve lo escrito ('' = está bien)
  errorDe(r: Regla): string {
    const valor = this.valores()[r.clave];
    const valido = valor !== null && valor >= r.minimo && valor <= r.maximo && (!r.entero || Number.isInteger(valor));
    if (valido) return '';
    return `Un número ${r.entero ? 'entero ' : ''}entre ${r.minimo} y ${r.maximo.toLocaleString('es-AR')}`;
  }

  // Guarda solo lo que cambió, en un solo pedido: o quedan todos o ninguno
  async guardar(event: Event) {
    event.preventDefault();
    if (!this.hayCambios() || this.hayErrores()) return;

    this.errorMsg.set('');
    this.okMsg.set('');
    this.guardando.set(true);
    try {
      const cambios = this.cambiadas().map(({ clave }) => ({ clave, valor: this.valores()[clave]! }));
      await this.configuracionService.guardar(cambios);
      this.guardados.update((g) => ({ ...g, ...Object.fromEntries(cambios.map((c) => [c.clave, c.valor])) }));
      this.okMsg.set('Los cambios se guardaron y ya valen para las próximas compras.');
    } catch (e: any) {
      this.errorMsg.set(e?.message ?? 'No se pudo guardar');
    } finally {
      this.guardando.set(false);
    }
  }
}
