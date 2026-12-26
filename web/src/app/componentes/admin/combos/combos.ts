import { Component, inject, signal, OnInit } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MenuCrearVer } from '../generico/menu-crear-ver/menu-crear-ver';
import { ComboService } from '../../../services/combo-service';
import { ComboConItems } from '../../../modelos/combo-model';
import { reordenar } from '../../../utilidades/ordenar';
import { EstadoProductoPipe } from '../../../pipes/producto/producto.pipes';
import { PesosPipe } from '../../../pipes/comunes/pesos.pipe';
import { FiltrarPipe } from '../../../pipes/comunes/filtrar.pipe';

// Combos del candy para el admin: varios productos a un precio fijo. Solo comida: las entradas se compran aparte.
@Component({
  imports: [MenuCrearVer, RouterLink, EstadoProductoPipe, PesosPipe, FiltrarPipe],
  selector: 'app-combos',
  styleUrls: ['../estilosAdmin/filtros-admin.css', '../estilosAdmin/lista-admin.css', './combos.css'],
  templateUrl: './combos.html',
})
export class Combos implements OnInit {
  private comboService = inject(ComboService);

  combos = signal<ComboConItems[]>([]);
  busqueda = signal('');
  cargando = signal(true);
  guardando = signal(false);
  errorMsg = signal('');

  async ngOnInit() {
    try {
      await this.cargar();
    } catch (e: any) {
      this.errorMsg.set(e?.message ?? 'No se pudieron cargar los combos');
    } finally {
      this.cargando.set(false);
    }
  }

  private async cargar() {
    this.combos.set(await this.comboService.getAll());
  }

  // '1 Pochoclos grandes + 2 Gaseosa'
  incluye(combo: ComboConItems): string {
    return combo.combo_items.map((i) => `${i.cantidad} ${i.productos.nombre}`).join(' + ');
  }

  // Cuánto menos paga el cliente que comprando todo por separado (0 si no conviene)
  ahorro(combo: ComboConItems): number {
    const productos = combo.combo_items.reduce((suma, i) => suma + i.productos.precio * i.cantidad, 0);
    return Math.max(0, productos - combo.precio);
  }

  // El cliente no ve un combo si alguno de sus productos (o la categoría del producto) está inactivo
  productosInactivos(combo: ComboConItems): string {
    return combo.combo_items
      .filter((i) => !i.productos.activo || !i.productos.categorias_producto.activa)
      .map((i) => i.productos.nombre)
      .join(', ');
  }

  mover(desde: number, hacia: number) {
    return this.guardar(() => this.comboService.ordenar(reordenar(this.combos(), desde, hacia)));
  }

  alternarActivo(combo: ComboConItems) {
    return this.guardar(() => this.comboService.cambiarActivo(combo, !combo.activo));
  }

  eliminar(combo: ComboConItems) {
    if (!confirm(`¿Eliminar el combo ${combo.nombre}?`)) return;
    return this.guardar(() => this.comboService.eliminar(combo.id));
  }

  // Ejecuta un cambio, muestra el error si falla y recarga la lista para ver lo que quedó guardado
  private async guardar(cambio: () => Promise<void>) {
    this.errorMsg.set('');
    this.guardando.set(true);
    try {
      await cambio();
      await this.cargar();
    } catch (e: any) {
      await this.cargar().catch(() => {}); // pudo guardarse una parte: se muestra lo que quedó
      this.errorMsg.set(e?.message ?? 'No se pudo guardar el cambio');
    } finally {
      this.guardando.set(false);
    }
  }
}
