import { Component, DestroyRef, ElementRef, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { PeliculaConGeneros } from '../../../modelos/pelicula-model';
import { PuntuacionPelicula } from '../../../modelos/resenia-model';
import { DuracionPipe } from '../../../pipes/comunes/duracion.pipe';
import { RestriccionEdadPipe } from '../../../pipes/pelicula/restriccion-edad.pipe';
import { PuntuacionPipe } from '../../../pipes/pelicula/puntuacion.pipe';

// Cada cuánto pasa sola a la película siguiente
const AVANCE_MS = 6000;
// Cuánto hay que deslizar el dedo (en px) para que cuente como "pasar de cartel"
const UMBRAL_DESLIZAR = 50;

// Carrusel de "Las más vendidas": un cartel a la vez, con flechas, foquitos y avance automático.
// Sigue el patrón "Carousel" de WAI-ARIA: se puede pausar, se detiene mientras la persona lo usa (mouse o teclado
// adentro) y arranca en pausa si el sistema pide "reducir movimiento".
@Component({
  imports: [RouterLink, DuracionPipe, RestriccionEdadPipe, PuntuacionPipe],
  selector: 'app-mas-vendidas',
  styleUrl: './mas-vendidas.css',
  templateUrl: './mas-vendidas.html',
  host: {
    '(mouseenter)': 'enUso.set(true)',
    '(mouseleave)': 'enUso.set(false)',
    '(focusin)': 'enUso.set(true)',
    '(focusout)': 'alSalirFoco($event)',
  },
})
export class MasVendidas {
  peliculas = input.required<PeliculaConGeneros[]>();
  enPreventa = input<Set<string>>(new Set());
  puntuaciones = input<Map<string, PuntuacionPelicula>>(new Map());
  dias = input<number>(30);

  // posición del cartel que se ve (0 = la más vendida)
  actual = signal(0);
  // avance automático: lo apaga el botón de pausa; arranca apagado si el sistema pide reducir movimiento
  reproduciendo = signal(!prefiereMenosMovimiento());
  // pausa mientras el mouse o el foco del teclado están dentro del carrusel (no cambia el botón)
  enUso = signal(false);

  private host = inject<ElementRef<HTMLElement>>(ElementRef);
  private inicioDeslizar: number | null = null;

  constructor() {
    const reloj = setInterval(() => {
      if (this.reproduciendo() && !this.enUso() && this.peliculas().length > 1) this.siguiente();
    }, AVANCE_MS);
    inject(DestroyRef).onDestroy(() => clearInterval(reloj));
  }

  // Las flechas y el avance automático dan la vuelta: después de la última viene la primera
  siguiente() {
    this.actual.update((i) => (i + 1) % this.peliculas().length);
  }

  anterior() {
    const total = this.peliculas().length;
    this.actual.update((i) => (i - 1 + total) % total);
  }

  irA(i: number) {
    this.actual.set(i);
  }

  alternarReproduccion() {
    this.reproduciendo.update((r) => !r);
  }

  // focusout también salta al moverse entre dos botones del carrusel: solo cuenta si el foco se fue afuera
  alSalirFoco(e: FocusEvent) {
    const destino = e.relatedTarget as Node | null;
    if (!destino || !this.host.nativeElement.contains(destino)) this.enUso.set(false);
  }

  // ---- Deslizar con el dedo: se compara dónde empezó y dónde terminó el toque ----
  alApoyar(e: PointerEvent) {
    if (e.pointerType === 'mouse') return; // con el mouse están las flechas
    this.inicioDeslizar = e.clientX;
  }

  alSoltar(e: PointerEvent) {
    if (this.inicioDeslizar === null) return;
    const recorrido = e.clientX - this.inicioDeslizar;
    this.inicioDeslizar = null;
    if (recorrido <= -UMBRAL_DESLIZAR) this.siguiente(); // dedo hacia la izquierda -> la que sigue
    if (recorrido >= UMBRAL_DESLIZAR) this.anterior();
  }

  etiquetaPuesto(i: number): string {
    return i === 0 ? 'La más vendida' : `Puesto ${i + 1}`;
  }
}

function prefiereMenosMovimiento(): boolean {
  return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
}
