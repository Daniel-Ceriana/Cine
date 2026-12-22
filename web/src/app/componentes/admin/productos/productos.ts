import { Component, inject, signal, computed, OnInit } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MenuCrearVer } from '../generico/menu-crear-ver/menu-crear-ver';
import { ProductoService } from '../../../services/producto-service';
import { CategoriaProductoService } from '../../../services/categoria-producto-service';
import { ComboService } from '../../../services/combo-service';
import { CategoriaProductoModel, ProductoModel } from '../../../modelos/producto-model';
import { ComboConItems } from '../../../modelos/combo-model';
import { reordenar } from '../../../utilidades/ordenar';
import { EstadoProductoPipe, EstadoCategoriaPipe } from '../../../pipes/producto/producto.pipes';
import { PesosPipe } from '../../../pipes/comunes/pesos.pipe';
import { FiltrarPipe } from '../../../pipes/comunes/filtrar.pipe';

// Catálogo del candy para el admin: los productos agrupados por categoría (en el orden que definió el admin).
@Component({
  imports: [MenuCrearVer, RouterLink, EstadoProductoPipe, EstadoCategoriaPipe, PesosPipe, FiltrarPipe],
  selector: 'app-productos',
  styleUrls: ['../estilosAdmin/filtros-admin.css', '../estilosAdmin/lista-admin.css', './productos.css'],
  templateUrl: './productos.html',
})
export class Productos implements OnInit {
  private productoService = inject(ProductoService);
  private categoriaService = inject(CategoriaProductoService);
  private comboService = inject(ComboService);

  productos = signal<ProductoModel[]>([]);
  categorias = signal<CategoriaProductoModel[]>([]);
  private combos = signal<ComboConItems[]>([]);
  busqueda = signal('');
  cargando = signal(true);
  guardando = signal(false);
  errorMsg = signal('');

  // id de categoría -> sus productos (ya vienen ordenados de la base)
  porCategoria = computed(() => {
    const mapa = new Map<string, ProductoModel[]>();
    for (const p of this.productos()) {
      mapa.set(p.categoria_id, [...(mapa.get(p.categoria_id) ?? []), p]);
    }
    return mapa;
  });

  // id de producto -> combos que lo incluyen
  porProducto = computed(() => {
    const mapa = new Map<string, ComboConItems[]>();
    for (const c of this.combos()) {
      for (const i of c.combo_items) mapa.set(i.producto_id, [...(mapa.get(i.producto_id) ?? []), c]);
    }
    return mapa;
  });

  async ngOnInit() {
    try {
      await this.cargar();
    } catch (e: any) {
      this.errorMsg.set(e?.message ?? 'No se pudo cargar el catálogo');
    } finally {
      this.cargando.set(false);
    }
  }

  private async cargar() {
    const [productos, categorias, combos] = await Promise.all([
      this.productoService.getAll(),
      this.categoriaService.getAll(),
      this.comboService.getAll(),
    ]);
    this.productos.set(productos);
    this.categorias.set(categorias);
    this.combos.set(combos);
  }

  nombresCombos(productoId: string): string {
    return (this.porProducto().get(productoId) ?? []).map((c) => c.nombre).join(', ');
  }

  // Sube o baja un producto dentro de su categoría
  mover(lista: ProductoModel[], desde: number, hacia: number) {
    return this.guardar(async () => {
      await Promise.all(reordenar(lista, desde, hacia).map((x) => this.productoService.cambiarOrden(x.id, x.orden)));
    });
  }

  // Un combo con un producto inactivo no se le muestra al cliente: hay que avisarlo antes de desactivarlo
  alternarActivo(producto: ProductoModel) {
    const activos = (this.porProducto().get(producto.id) ?? []).filter((c) => c.activo).map((c) => c.nombre);
    if (producto.activo && activos.length > 0) {
      const aviso =
        activos.length === 1
          ? `Está en ${activos[0]}: los clientes van a dejar de ver ese combo.`
          : `Está en ${activos.join(', ')}: los clientes van a dejar de ver esos combos.`;
      if (!confirm(`${aviso}\n\n¿Desactivar ${producto.nombre}?`)) return;
    }

    const { id, created_at, ...datos } = producto;
    this.guardar(async () => {
      await this.productoService.modificar(id, { ...datos, activo: !producto.activo });
    });
  }

  eliminar(producto: ProductoModel) {
    if (!confirm(`¿Eliminar ${producto.nombre}?`)) return;
    this.guardar(() => this.productoService.eliminar(producto.id));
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
