import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { ReporteService } from '../../../services/reporte-service';
import { FilaRanking } from '../../../modelos/ranking-model';
import { FilaReporte } from '../../../modelos/reporte-model';
import { FilaOcupacion } from '../../../modelos/ocupacion-model';
import { Grafico } from '../../compartido/grafico/grafico';
import { hoyAr } from '../../../utilidades/fechas-ar';
import { moverPeriodo, periodoDe, VistaPeriodo } from '../../../utilidades/periodos';
import { entradasYCandy, puntosOcupacion, textoPorcentaje, ventasPorDia } from '../../../utilidades/graficos-datos';
import {
  graficoEntradasYCandy,
  graficoOcupacion,
  graficoRanking,
  graficoVentas,
} from '../../../utilidades/graficos-estilo';

// Gráficos del admin, de una semana o de un mes. Dos formas de medir el período:
//  * Ventas y candy: por el día en que se pagó (los mismos números que el reporte de facturación).
//  * Rankings y ocupación: por el día de la función, sin las compras canceladas.
@Component({
  imports: [Grafico],
  selector: 'app-graficos',
  styleUrls: ['../estilosAdmin/filtros-admin.css', './graficos.css'],
  templateUrl: './graficos.html',
})
export class Graficos implements OnInit {
  private reporteService = inject(ReporteService);

  vista = signal<VistaPeriodo>('mes');
  // Un día cualquiera del período que se está mirando (las flechas lo mueven de a una semana o un mes)
  referencia = signal(hoyAr());
  periodo = computed(() => periodoDe(this.vista(), this.referencia()));
  private anterior = computed(() => periodoDe(this.vista(), moverPeriodo(this.vista(), this.referencia(), -1)));
  esActual = computed(() => this.periodo().desde === periodoDe(this.vista(), hoyAr()).desde);

  private facturacion = signal<FilaReporte[]>([]); // la del período anterior y la del elegido, juntas
  private peliculas = signal<FilaRanking[]>([]);
  private productos = signal<FilaRanking[]>([]);
  private combos = signal<FilaRanking[]>([]);
  private ocupacion = signal<FilaOcupacion[]>([]);
  cargando = signal(false);
  errorMsg = signal('');
  errorOcupacion = signal('');

  // ---- Lo que recibe cada <app-grafico>: qué dibujar y la tabla para lectores de pantalla ----
  ventas = computed(() => {
    const actual = this.periodo();
    const anterior = this.anterior();
    const puntos = ventasPorDia(this.facturacion(), this.vista(), actual, anterior, hoyAr());
    return {
      armar: puntos.some((p) => p.actual || p.anterior)
        ? graficoVentas(puntos, actual.etiqueta, anterior.etiqueta)
        : null,
      columnas: ['Día', actual.etiqueta, anterior.etiqueta],
      filas: puntos.map((p) => [p.etiqueta, p.actual ?? 'Sin datos', p.anterior ?? 'Sin datos']),
    };
  });

  candy = computed(() => {
    const barras = entradasYCandy(this.facturacion(), this.vista(), this.periodo());
    return {
      armar: barras.some((b) => b.entradas || b.candy) ? graficoEntradasYCandy(barras) : null,
      columnas: ['Días', 'Entradas ($)', 'Candy ($)'],
      filas: barras.map((b) => [b.etiqueta, b.entradas, b.candy]),
    };
  });

  rankings = computed(() => [
    this.ranking('Películas más vistas', 'entradas', this.peliculas()),
    this.ranking('Productos más vendidos', 'unidades', this.productos(), 'Sin contar los que vienen en un combo.'),
    this.ranking('Combos más vendidos', 'unidades', this.combos()),
  ]);

  horarios = computed(() => {
    const puntos = puntosOcupacion(this.ocupacion());
    const masLleno = puntos.reduce((a, b) => (b.porcentaje > a.porcentaje ? b : a), puntos[0]);
    const hayVentas = !!masLleno && masLleno.porcentaje > 0;
    const horas = new Set(puntos.map((p) => p.hora)).size;
    return {
      armar: hayVentas ? graficoOcupacion(puntos) : null,
      ayuda: hayVentas
        ? `Cuanto más grande el círculo, más llena la sala. El horario más lleno: ${masLleno.dia} ${masLleno.hora}, con ${textoPorcentaje(masLleno.porcentaje)}.`
        : '',
      alto: hayVentas ? horas * 50 + 50 : 160,
      columnas: ['Día', 'Hora', 'Ocupación', 'Funciones'],
      filas: puntos.map((p) => [p.dia, p.hora, textoPorcentaje(p.porcentaje), p.funciones]),
    };
  });

  private ranking(titulo: string, unidad: string, filas: FilaRanking[], ayuda = '') {
    return {
      titulo,
      ayuda,
      armar: filas.length > 0 ? graficoRanking(filas, unidad) : null,
      columnas: ['Nombre', unidad],
      filas: filas.map((f) => [f.nombre, f.cantidad]),
    };
  }

  private consulta = 0; // si se cambia de período mientras se carga, solo vale la última consulta

  async ngOnInit() {
    await this.cargar();
  }

  async elegirVista(vista: VistaPeriodo) {
    this.vista.set(vista);
    await this.cargar();
  }

  async mover(direccion: -1 | 1) {
    this.referencia.set(moverPeriodo(this.vista(), this.referencia(), direccion));
    await this.cargar();
  }

  async hoy() {
    this.referencia.set(hoyAr());
    await this.cargar();
  }

  private async cargar() {
    const consulta = ++this.consulta;
    const { desde, hasta } = this.periodo();
    this.errorMsg.set('');
    this.cargando.set(true);
    try {
      const [facturacion, peliculas, productos, combos, ocupacion] = await Promise.all([
        this.reporteService.getFacturacion(this.anterior().desde, hasta), // los dos períodos son seguidos
        this.reporteService.getRanking('peliculas', desde, hasta),
        this.reporteService.getRanking('productos', desde, hasta),
        this.reporteService.getRanking('combos', desde, hasta),
        // Si falla solo la ocupación, los demás gráficos se ven igual
        this.reporteService.getOcupacion(desde, hasta).catch(() => null),
      ]);
      if (consulta !== this.consulta) return;
      this.facturacion.set(facturacion);
      this.peliculas.set(peliculas);
      this.productos.set(productos);
      this.combos.set(combos);
      this.ocupacion.set(ocupacion ?? []);
      this.errorOcupacion.set(ocupacion ? '' : 'No se pudo cargar la ocupación.');
    } catch (e: any) {
      // La plantilla muestra el error en lugar de los gráficos, así no quedan datos de otro período a la vista
      if (consulta === this.consulta) this.errorMsg.set(e?.message ?? 'No se pudieron cargar los gráficos');
    } finally {
      if (consulta === this.consulta) this.cargando.set(false);
    }
  }
}
