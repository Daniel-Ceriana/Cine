import { Component, DestroyRef, ElementRef, effect, inject, input, viewChild } from '@angular/core';
import type { Chart } from 'chart.js';
import { ArmarGrafico } from '../../../utilidades/graficos-estilo';

// Un gráfico de Chart.js con su título (la librería se carga recién cuando hay algo para dibujar).
// Qué se dibuja lo dice `armar` (ver utilidades/graficos-estilo.ts); null = no hay datos.
// Los lectores de pantalla no leen el canvas: reciben los mismos datos en una tabla que no se ve.
@Component({
  selector: 'app-grafico',
  styleUrl: './grafico.css',
  templateUrl: './grafico.html',
})
export class Grafico {
  titulo = input.required<string>();
  ayuda = input('');
  armar = input.required<ArmarGrafico | null>();
  alto = input(280); // en píxeles
  cargando = input(false);
  error = input('');
  vacio = input('Sin ventas en este período.');
  // La tabla para lectores de pantalla
  columnas = input.required<string[]>();
  filas = input.required<(string | number)[][]>();

  private lienzo = viewChild<ElementRef<HTMLCanvasElement>>('lienzo');
  private grafico: Chart | null = null;
  private version = 0; // para ignorar un dibujo viejo si llegó uno más nuevo mientras se cargaba Chart.js

  constructor() {
    // Cada vez que cambian los datos (o aparece el canvas) se vuelve a dibujar
    effect(() => {
      void this.dibujar(this.lienzo()?.nativeElement ?? null, this.armar());
    });
    inject(DestroyRef).onDestroy(() => {
      this.version++;
      this.grafico?.destroy();
    });
  }

  private async dibujar(canvas: HTMLCanvasElement | null, armar: ArmarGrafico | null) {
    const version = ++this.version;
    this.grafico?.destroy();
    this.grafico = null;
    if (!canvas || !armar) return;

    // Se registra solo lo que se usa: así Chart.js pesa lo mínimo
    const {
      Chart, BarController, BarElement, LineController, LineElement, BubbleController, PointElement,
      CategoryScale, LinearScale, Tooltip, Legend,
    } = await import('chart.js');
    if (version !== this.version) return;
    Chart.register(
      BarController, BarElement, LineController, LineElement, BubbleController, PointElement,
      CategoryScale, LinearScale, Tooltip, Legend,
    );

    const estilo = getComputedStyle(canvas);
    const color = (nombre: string) => estilo.getPropertyValue(`--${nombre}`).trim();
    Chart.defaults.font.family = estilo.fontFamily;
    Chart.defaults.font.size = 13;
    Chart.defaults.animation = false;
    Chart.defaults.maintainAspectRatio = false; // ocupa la altura de su contenedor

    this.grafico = new Chart(
      canvas,
      armar({
        tinta: color('tinta'),
        borde: color('crema-borde'),
        superficie: color('crema-superficie'),
        bordo: color('bordo'),
        rojo: color('rojo'),
      }),
    );
  }
}
