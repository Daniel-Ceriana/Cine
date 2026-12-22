import { Component, computed, inject, signal, OnInit } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ConfirmarSalida, confirmarDescartar } from '../../../guards/salida-guard';
import { PuntosService } from '../../../services/puntos-service';
import { ProductoService } from '../../../services/producto-service';
import { RecompensaModel } from '../../../modelos/puntos-model';
import { ProductoModel } from '../../../modelos/producto-model';
import { PesosPipe } from '../../../pipes/comunes/pesos.pipe';

// Todo lo que se puede canjear con puntos. El costo de la entrada se cambia acá; el de cada producto del candy, en el
// propio producto. Los puntos se ganan solos: 1 por cada peso efectivamente pagado (ya con el descuento aplicado), así
// que un costo de 500 puntos equivale a $ 500 en compras.
@Component({
  imports: [RouterLink, PesosPipe],
  selector: 'app-puntos',
  styleUrls: ['../estilosAdmin/lista-admin.css', './puntos.css'],
  templateUrl: './puntos.html',
})
export class Puntos implements OnInit, ConfirmarSalida {
  private puntosService = inject(PuntosService);
  private productoService = inject(ProductoService);

  entrada = signal<RecompensaModel | null>(null);
  productos = signal<ProductoModel[]>([]); // solo los que se pueden canjear
  costo = signal<number | null>(null); // lo escrito para la entrada, todavía sin guardar

  cargando = signal(true);
  guardando = signal(false);
  errorMsg = signal('');

  costoValido = computed(() => Number.isInteger(this.costo()) && this.costo()! > 0);
  cambio = computed(() => this.entrada() !== null && this.costo() !== this.entrada()!.costo_puntos);

  async ngOnInit() {
    try {
      const [recompensas, productos] = await Promise.all([
        this.puntosService.getRecompensas(),
        this.productoService.getAll(),
      ]);
      this.entrada.set(recompensas.find((r) => r.tipo === 'entrada') ?? null);
      this.costo.set(this.entrada()?.costo_puntos ?? null);
      this.productos.set(productos.filter((p) => p.costo_puntos !== null));
    } catch (e: any) {
      this.errorMsg.set(e?.message ?? 'No se pudo cargar lo que se canjea');
    } finally {
      this.cargando.set(false);
    }
  }

  // canDeactivate: un costo escrito y sin guardar cuenta como cambio
  puedeSalir(): boolean {
    return confirmarDescartar(this.cambio());
  }

  // Un campo vacío es null, no 0
  escribirCosto(texto: string) {
    this.costo.set(texto === '' ? null : Number(texto));
  }

  guardarCosto(event: Event) {
    event.preventDefault();
    if (!this.costoValido() || !this.cambio()) return;
    return this.guardar({ costo_puntos: this.costo()!, activa: this.entrada()!.activa });
  }

  // Usa el costo guardado: activar o desactivar no guarda lo que se esté escribiendo
  alternarActiva(entrada: RecompensaModel) {
    return this.guardar({ costo_puntos: entrada.costo_puntos, activa: !entrada.activa });
  }

  private async guardar(cambios: { costo_puntos: number; activa: boolean }) {
    this.errorMsg.set('');
    this.guardando.set(true);
    try {
      await this.puntosService.modificarRecompensa(this.entrada()!.id, cambios);
      this.entrada.update((e) => ({ ...e!, ...cambios }));
    } catch (e: any) {
      this.errorMsg.set(e?.message ?? 'No se pudo guardar');
    } finally {
      this.guardando.set(false);
    }
  }
}
