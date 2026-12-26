import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { form, FormField } from '@angular/forms/signals';
import { LogService } from '../../../services/log-service';
import { FiltrosLog, LogModel, UsuarioLog } from '../../../modelos/log-model';
import { ETIQUETA_ACCION, ETIQUETA_ENTIDAD } from '../../../pipes/log/log.pipes';
import { RolUsuarioPipe } from '../../../pipes/usuario/rol-usuario.pipe';
import { DiaArPipe, HoraArPipe } from '../../../pipes/comunes/fechas-ar.pipes';
import { hoyAr, partesAr, sumarDias } from '../../../utilidades/fechas-ar';
import { filasCambios, filasDatos, filasFunciones, textoDescripcion, textoProducto, tieneDetalle } from '../../../utilidades/log-detalle';

// Cuántos renglones se piden por vez
const POR_PAGINA = 50;
// Por defecto se ve la última semana
const DIAS_INICIALES = 7;
// Las acciones que sacan algo: van en rojo
const ACCIONES_BAJA = ['eliminar', 'cancelar', 'desactivar'];

// Log de actividad del admin y los empleados. Lo escribe la API con cada cambio: acá solo se filtra y se lee.
@Component({
  imports: [FormField, RolUsuarioPipe, DiaArPipe, HoraArPipe],
  selector: 'app-log',
  styleUrls: ['../estilosAdmin/filtros-admin.css', './log.css'],
  templateUrl: './log.html',
})
export class Log implements OnInit {
  private logService = inject(LogService);

  readonly acciones = Object.entries(ETIQUETA_ACCION).map(([valor, nombre]) => ({ valor, nombre }));
  readonly entidades = Object.entries(ETIQUETA_ENTIDAD).map(([valor, nombre]) => ({ valor, nombre }));

  // Los filtros de la búsqueda ('' = todos)
  private model = signal(this.filtrosIniciales());
  filtrosForm = form(this.model);

  usuarios = signal<UsuarioLog[]>([]);
  registros = signal<LogModel[]>([]);
  // Los registros separados por día (hora argentina); ya vienen del más nuevo al más viejo
  dias = computed(() => {
    const dias: { fecha: string; registros: LogModel[] }[] = [];
    for (const r of this.registros()) {
      const { fecha } = partesAr(r.created_at);
      const ultimo = dias[dias.length - 1];
      if (ultimo?.fecha === fecha) ultimo.registros.push(r);
      else dias.push({ fecha, registros: [r] });
    }
    return dias;
  });
  abiertos = signal<Set<string>>(new Set());
  hayMas = signal(false);
  cargando = signal(false);
  cargandoMas = signal(false);
  errorMsg = signal('');

  // Los filtros con los que se hizo la búsqueda que se está mostrando ("Cargar más" sigue con esos, no con lo que se esté editando)
  private aplicados: FiltrosLog = this.filtrosIniciales();
  private busqueda = 0; // si se busca de nuevo mientras se carga, solo vale la última

  // Por qué no se puede buscar con las fechas elegidas ('' = se puede)
  errorFechas = computed(() => {
    const { desde, hasta } = this.model();
    if (!desde || !hasta) return 'Elegí las dos fechas para ver la actividad.';
    if (desde > hasta) return 'La fecha "desde" no puede ser posterior a la fecha "hasta".';
    return '';
  });

  // Las funciones de formato viven en utilidades/log-detalle.ts; acá solo se exponen a la plantilla
  readonly filasCambios = filasCambios;
  readonly filasDatos = filasDatos;
  readonly filasFunciones = filasFunciones;
  readonly textoDescripcion = textoDescripcion;
  readonly textoProducto = textoProducto;
  readonly tieneDetalle = tieneDetalle;

  private filtrosIniciales(): FiltrosLog {
    const hoy = hoyAr();
    return { usuarioId: '', accion: '', entidad: '', desde: sumarDias(hoy, -(DIAS_INICIALES - 1)), hasta: hoy };
  }

  async ngOnInit() {
    this.logService.getUsuarios().then((u) => this.usuarios.set(u)).catch(() => {}); // sin la lista igual se puede filtrar por lo demás
    await this.buscarConFiltros();
  }

  // Se busca de nuevo cada vez que cambia un filtro
  async cambioFiltro() {
    if (this.errorFechas() || this.model().desde < '2000-01-01') return; // mientras se escribe el año pasa por valores como 0002
    await this.buscarConFiltros();
  }

  async limpiar() {
    this.model.set(this.filtrosIniciales());
    await this.buscarConFiltros();
  }

  private async buscarConFiltros() {
    const busqueda = ++this.busqueda;
    this.aplicados = this.model();
    this.errorMsg.set('');
    this.cargando.set(true);
    try {
      const pagina = await this.logService.getPagina(this.aplicados, 0, POR_PAGINA);
      if (busqueda !== this.busqueda) return;
      this.registros.set(pagina);
      this.abiertos.set(new Set());
      this.hayMas.set(pagina.length === POR_PAGINA);
    } catch (e: any) {
      if (busqueda === this.busqueda) this.errorMsg.set(e?.message ?? 'No se pudo cargar el log');
    } finally {
      if (busqueda === this.busqueda) this.cargando.set(false);
    }
  }

  async cargarMas() {
    const busqueda = this.busqueda;
    this.cargandoMas.set(true);
    try {
      const pagina = await this.logService.getPagina(this.aplicados, this.registros().length, POR_PAGINA);
      if (busqueda !== this.busqueda) return;
      this.registros.update((lista) => [...lista, ...pagina]);
      this.hayMas.set(pagina.length === POR_PAGINA);
    } catch (e: any) {
      this.errorMsg.set(e?.message ?? 'No se pudo cargar más actividad');
    } finally {
      this.cargandoMas.set(false);
    }
  }

  esBaja(r: LogModel): boolean {
    return ACCIONES_BAJA.includes(r.accion);
  }

  estaAbierto(id: string): boolean {
    return this.abiertos().has(id);
  }

  alternar(id: string) {
    this.abiertos.update((set) => {
      const nuevo = new Set(set);
      if (nuevo.has(id)) nuevo.delete(id);
      else nuevo.add(id);
      return nuevo;
    });
  }
}
