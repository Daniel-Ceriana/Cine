import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { form, FormField } from '@angular/forms/signals';
import { ReporteService } from '../../../services/reporte-service';
import { FilaReporte } from '../../../modelos/reporte-model';
import { PesosPipe } from '../../../pipes/comunes/pesos.pipe';
import { hoyAr, sumarDias } from '../../../utilidades/fechas-ar';
import { COLUMNAS_REPORTE, fechaCompleta, totalizar } from '../../../utilidades/reporte';

// Las columnas que alcanzan para el día a día; las demás se ven con "Ver todas las columnas"
const COLUMNAS_PRINCIPALES = ['entradas', 'ventas_total', 'cancelado', 'neto'];

// Reporte de facturación por día, con exportación a PDF y a Excel.
// Cada compra cuenta el día en que se pagó; las canceladas se restan el día en que se cancelaron.
@Component({
  imports: [FormField, PesosPipe],
  selector: 'app-reportes',
  styleUrls: ['../estilosAdmin/filtros-admin.css', './reportes.css'],
  templateUrl: './reportes.html',
})
export class Reportes implements OnInit {
  private reporteService = inject(ReporteService);

  // Se eligen acá las columnas de la pantalla; el PDF y el Excel siempre llevan todas
  todasLasColumnas = signal(false);
  columnas = computed(() =>
    this.todasLasColumnas() ? COLUMNAS_REPORTE : COLUMNAS_REPORTE.filter((c) => COLUMNAS_PRINCIPALES.includes(c.clave)),
  );

  private model = signal({ desde: '', hasta: '' });
  rangoForm = form(this.model);

  filas = signal<FilaReporte[]>([]);
  // El período que se está mostrando (los archivos exportados usan este, no lo que se está escribiendo)
  periodo = signal<{ desde: string; hasta: string } | null>(null);
  cargando = signal(false);
  exportando = signal<'pdf' | 'excel' | null>(null);
  errorMsg = signal('');

  totales = computed(() => totalizar(this.filas()));

  // El atajo que coincide con lo que se está mostrando, para marcarlo
  atajo = computed<'7' | '30' | 'mes' | null>(() => {
    const p = this.periodo();
    const hoy = hoyAr();
    if (!p || p.hasta !== hoy) return null;
    if (p.desde === sumarDias(hoy, -6)) return '7';
    if (p.desde === sumarDias(hoy, -29)) return '30';
    return p.desde === `${hoy.slice(0, 8)}01` ? 'mes' : null;
  });

  private consulta = 0; // si se cambia de período mientras se carga, solo vale la última consulta

  // Por qué no se puede consultar con las fechas elegidas ('' = se puede)
  errorFechas = computed(() => {
    const { desde, hasta } = this.model();
    if (!desde || !hasta) return 'Elegí las dos fechas para ver el reporte.';
    if (desde > hasta) return 'La fecha "desde" no puede ser posterior a la fecha "hasta".';
    return '';
  });

  async ngOnInit() {
    await this.ultimosDias(30);
  }

  // ---- Atajos de período ----
  async ultimosDias(dias: number) {
    const hoy = hoyAr();
    await this.consultar(sumarDias(hoy, -(dias - 1)), hoy);
  }

  async esteMes() {
    const hoy = hoyAr();
    await this.consultar(`${hoy.slice(0, 8)}01`, hoy);
  }

  // ---- Fechas elegidas a mano: se consulta apenas son válidas ----
  async cambioFecha() {
    const { desde, hasta } = this.model();
    if (this.errorFechas() || desde < '2000-01-01') return; // mientras se escribe el año pasa por valores como 0002
    await this.consultar(desde, hasta);
  }

  private async consultar(desde: string, hasta: string) {
    const consulta = ++this.consulta;
    this.model.set({ desde, hasta });
    this.errorMsg.set('');
    this.cargando.set(true);
    try {
      const filas = await this.reporteService.getFacturacion(desde, hasta);
      if (consulta !== this.consulta) return;
      this.filas.set(filas);
      this.periodo.set({ desde, hasta });
    } catch (e: any) {
      if (consulta === this.consulta) this.errorMsg.set(e?.message ?? 'No se pudo generar el reporte');
    } finally {
      if (consulta === this.consulta) this.cargando.set(false);
    }
  }

  // ---- Exportación (las librerías se cargan recién al tocar el botón) ----
  async exportarPdf() {
    await this.exportar('pdf');
  }

  async exportarExcel() {
    await this.exportar('excel');
  }

  private async exportar(formato: 'pdf' | 'excel') {
    const periodo = this.periodo();
    if (!periodo) return;

    this.errorMsg.set('');
    this.exportando.set(formato);
    try {
      if (formato === 'pdf') {
        const { descargarReportePdf } = await import('../../../utilidades/reporte-pdf');
        await descargarReportePdf(this.filas(), periodo.desde, periodo.hasta);
      } else {
        const { descargarReporteExcel } = await import('../../../utilidades/reporte-excel');
        await descargarReporteExcel(this.filas(), periodo.desde, periodo.hasta);
      }
    } catch (e: any) {
      this.errorMsg.set(e?.message ?? 'No se pudo generar el archivo');
    } finally {
      this.exportando.set(null);
    }
  }

  // '15/12', o '15/12/2026' si el período abarca más de un año
  dia(iso: string): string {
    const p = this.periodo();
    const completa = fechaCompleta(iso);
    return p?.desde.slice(0, 4) === p?.hasta.slice(0, 4) ? completa.slice(0, 5) : completa;
  }
}
