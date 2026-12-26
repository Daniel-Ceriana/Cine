import { Component, computed, effect, input, output, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CompraDetalle } from '../../../../modelos/compra-model';
import { DiaArPipe, HoraArPipe } from '../../../../pipes/comunes/fechas-ar.pipes';
import { PesosPipe } from '../../../../pipes/comunes/pesos.pipe';
import { PuntosPipe } from '../../../../pipes/puntos/puntos.pipes';
import { candyDe } from '../../../../utilidades/compra';
import { descargarCompraPdf, generarQr } from '../../../../utilidades/entrada-pdf';

// El final de la compra: la entrada lista, con su QR y su código
@Component({
  selector: 'app-entrada-lista',
  imports: [RouterLink, PesosPipe, PuntosPipe, DiaArPipe, HoraArPipe],
  styleUrl: './entrada-lista.css',
  templateUrl: './entrada-lista.html',
})
export class EntradaLista {
  compra = input.required<CompraDetalle>();
  conCuenta = input(false);
  otra = output<void>();

  qrUrl = signal('');
  descargando = signal(false);
  errorMsg = signal('');

  butacas = computed(() => this.compra().compra_butacas.map((b) => b.butaca_codigo).join(', '));
  candy = computed(() => candyDe(this.compra()).map((p) => `${p.cantidad} × ${p.nombre}`).join(', '));
  pagado = computed(() => this.compra().total - this.compra().credito_usado);

  constructor() {
    // Si el QR no se pudo generar, alcanza con el código escrito
    effect(() => {
      generarQr(this.compra().codigo).then((url) => this.qrUrl.set(url)).catch(() => {});
    });
  }

  async descargarPdf() {
    this.descargando.set(true);
    this.errorMsg.set('');
    try {
      await descargarCompraPdf(this.compra());
    } catch {
      this.errorMsg.set('No se pudo generar el PDF. Probá de nuevo.');
    } finally {
      this.descargando.set(false);
    }
  }
}
