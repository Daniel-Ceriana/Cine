import { Component, computed, input, output, signal } from '@angular/core';
import { CompraDetalle } from '../../../modelos/compra-model';
import { candyDe } from '../../../utilidades/compra';
import { descargarCompraPdf, generarQr } from '../../../utilidades/entrada-pdf';
import { PesosPipe } from '../../../pipes/comunes/pesos.pipe';
import { DiaArPipe, HoraArPipe } from '../../../pipes/comunes/fechas-ar.pipes';
import { FormatoSalaPipe } from '../../../pipes/sala/sala.pipes';
import { IdiomaFuncionPipe } from '../../../pipes/funcion/idioma-funcion.pipe';
import { EstadoCompraPipe } from '../../../pipes/compra/estado-compra.pipe';

// Una compra ya pagada: resumen, QR y código para presentar, descarga del PDF y, si corresponde, cancelación.
// La usan "Mis compras" (con cuenta) y "Mi entrada" (quien compró sin cuenta, que no puede cancelar).
@Component({
  selector: 'app-tarjeta-compra',
  imports: [PesosPipe, DiaArPipe, HoraArPipe, FormatoSalaPipe, IdiomaFuncionPipe, EstadoCompraPipe],
  styleUrl: './tarjeta-compra.css',
  templateUrl: './tarjeta-compra.html',
})
export class TarjetaCompra {
  compra = input.required<CompraDetalle>();
  puedeCancelar = input(false); // solo con cuenta: el crédito se acredita en la cuenta
  horasCancelacion = input(2); // se cancela hasta estas horas antes de la función
  cancelando = input(false);
  cancelar = output<CompraDetalle>();

  verEntrada = signal(false);
  qrUrl = signal('');
  descargando = signal(false);
  errorMsg = signal('');

  butacas = computed(() => this.compra().compra_butacas.map((b) => b.butaca_codigo)); // ya vienen ordenadas
  restriccion = computed(() => this.compra().funciones.peliculas.restriccion_edad);

  productos = computed(() => candyDe(this.compra()));

  // Cuándo deja de poder cancelarse (se ve en pantalla)
  limiteCancelacion = computed(
    () => new Date(new Date(this.compra().funciones.inicio).getTime() - this.horasCancelacion() * 3_600_000),
  );

  // Por qué no se puede cancelar (null = se puede). La API vuelve a controlarlo al cancelar.
  motivoNoCancelable = computed<string | null>(() => {
    const c = this.compra();
    if (c.estado !== 'pagada') return null; // si ya está cancelada no hace falta explicar nada
    if (c.entrada_validada_at || c.candy_entregado_at) return 'La entrada o el candy ya fueron utilizados.';
    if (this.limiteCancelacion().getTime() <= Date.now()) {
      return `Ya no se puede cancelar: solo hasta ${this.horasCancelacion()} horas antes de la función.`;
    }
    return null;
  });

  async alternarEntrada() {
    this.verEntrada.update((v) => !v);
    if (this.verEntrada() && !this.qrUrl()) {
      this.qrUrl.set(await generarQr(this.compra().codigo).catch(() => ''));
    }
  }

  async descargarPdf() {
    this.descargando.set(true);
    this.errorMsg.set('');
    try {
      await descargarCompraPdf(this.compra());
    } catch (e: any) {
      this.errorMsg.set(e?.message ?? 'No se pudo generar el PDF');
    } finally {
      this.descargando.set(false);
    }
  }

  pedirCancelacion() {
    const c = this.compra();
    const texto =
      `¿Cancelar la compra para ${c.funciones.peliculas.nombre}? ` +
      `No se devuelve dinero: se acreditan ${c.total.toLocaleString('es-AR', { style: 'currency', currency: 'ARS' })} de crédito en tu cuenta.`;
    if (confirm(texto)) this.cancelar.emit(c);
  }
}
