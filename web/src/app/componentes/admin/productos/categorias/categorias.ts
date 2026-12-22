import { Component, inject, signal, OnInit } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ConfirmarSalida, confirmarDescartar } from '../../../../guards/salida-guard';
import { CategoriaProductoService } from '../../../../services/categoria-producto-service';
import { ProductoService } from '../../../../services/producto-service';
import { CategoriaProductoModel } from '../../../../modelos/producto-model';
import { reordenar, siguienteOrden } from '../../../../utilidades/ordenar';
import { EstadoCategoriaPipe } from '../../../../pipes/producto/producto.pipes';

const MAX_NOMBRE = 50;

// Categorías del candy (pochoclos, bebidas, etc.). Una categoría inactiva oculta al cliente todos sus productos.
// No se puede eliminar una categoría que tenga productos: la base lo impide y se la desactiva.
@Component({
  imports: [RouterLink, EstadoCategoriaPipe],
  selector: 'app-categorias-producto',
  styleUrls: ['../../estilosAdmin/lista-admin.css', './categorias.css'],
  templateUrl: './categorias.html',
})
export class Categorias implements OnInit, ConfirmarSalida {
  private categoriaService = inject(CategoriaProductoService);
  private productoService = inject(ProductoService);

  readonly maxNombre = MAX_NOMBRE;

  categorias = signal<CategoriaProductoModel[]>([]);
  cantidades = signal<Map<string, number>>(new Map()); // id de categoría -> cuántos productos tiene
  cargando = signal(true);
  guardando = signal(false);
  errorMsg = signal('');

  nombreNuevo = signal('');
  // La que se está modificando (en su mismo renglón) y el nombre escrito
  editando = signal<CategoriaProductoModel | null>(null);
  nombreEditado = signal('');

  async ngOnInit() {
    try {
      await this.cargar();
    } catch (e: any) {
      this.errorMsg.set(e?.message ?? 'No se pudieron cargar las categorías');
    } finally {
      this.cargando.set(false);
    }
  }

  private async cargar() {
    const [categorias, productos] = await Promise.all([this.categoriaService.getAll(), this.productoService.getAll()]);
    const cantidades = new Map<string, number>();
    for (const p of productos) cantidades.set(p.categoria_id, (cantidades.get(p.categoria_id) ?? 0) + 1);

    this.categorias.set(categorias);
    this.cantidades.set(cantidades);
  }

  // canDeactivate: un nombre escrito y sin guardar cuenta como cambio
  puedeSalir(): boolean {
    const editando = this.editando();
    return confirmarDescartar(
      this.nombreNuevo().trim() !== '' || (editando !== null && this.nombreEditado().trim() !== editando.nombre),
    );
  }

  editar(categoria: CategoriaProductoModel) {
    this.errorMsg.set('');
    this.editando.set(categoria);
    this.nombreEditado.set(categoria.nombre);
  }

  crear(event: Event) {
    event.preventDefault();
    const nombre = this.nombreNuevo().trim();
    if (!nombre) return;

    return this.guardar(async () => {
      // va al final de la lista; después se puede mover con las flechas
      await this.categoriaService.crear({ nombre, orden: siguienteOrden(this.categorias()), activa: true });
      this.nombreNuevo.set('');
    });
  }

  guardarNombre(event: Event) {
    event.preventDefault();
    const categoria = this.editando();
    const nombre = this.nombreEditado().trim();
    if (!categoria || !nombre) return;

    return this.guardar(async () => {
      await this.categoriaService.modificar(categoria.id, { nombre, orden: categoria.orden, activa: categoria.activa });
      this.editando.set(null);
    });
  }

  mover(desde: number, hacia: number) {
    return this.guardar(async () => {
      const cambios = reordenar(this.categorias(), desde, hacia);
      await Promise.all(cambios.map((x) => this.categoriaService.cambiarOrden(x.id, x.orden)));
    });
  }

  alternarActiva(categoria: CategoriaProductoModel) {
    const productos = this.cantidades().get(categoria.id) ?? 0;
    if (categoria.activa && productos > 0) {
      const aviso =
        productos === 1
          ? 'Los clientes van a dejar de ver su producto, y los combos que lo incluyan.'
          : `Los clientes van a dejar de ver sus ${productos} productos, y los combos que los incluyan.`;
      if (!confirm(`${aviso}\n\n¿Desactivar ${categoria.nombre}?`)) return;
    }

    return this.guardar(async () => {
      await this.categoriaService.modificar(categoria.id, {
        nombre: categoria.nombre,
        orden: categoria.orden,
        activa: !categoria.activa,
      });
    });
  }

  eliminar(categoria: CategoriaProductoModel) {
    if (!confirm(`¿Eliminar la categoría ${categoria.nombre}?`)) return;
    return this.guardar(() => this.categoriaService.eliminar(categoria.id));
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
      this.errorMsg.set(e?.message ?? 'No se pudo guardar la categoría');
    } finally {
      this.guardando.set(false);
    }
  }
}
