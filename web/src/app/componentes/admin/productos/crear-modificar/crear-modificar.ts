import { Component, inject, signal, computed, OnInit } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { form, FormField } from '@angular/forms/signals';
import { ConfirmarSalida, confirmarDescartar } from '../../../../guards/salida-guard';
import { ProductoService } from '../../../../services/producto-service';
import { CategoriaProductoService } from '../../../../services/categoria-producto-service';
import { CategoriaProductoModel, ProductoModel } from '../../../../modelos/producto-model';
import { SelectorGaleria } from '../../generico/selector-galeria/selector-galeria';
import { PesosPipe } from '../../../../pipes/comunes/pesos.pipe';

// Crear o modificar un producto del candy, con su vista previa al costado
@Component({
  imports: [FormField, RouterLink, SelectorGaleria, PesosPipe],
  selector: 'app-crear-modificar-producto',
  styleUrls: ['../../estilosAdmin/form-admin.css', './crear-modificar.css'],
  templateUrl: './crear-modificar.html',
})
export class CrearModificarProducto implements OnInit, ConfirmarSalida {
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private productoService = inject(ProductoService);
  private categoriaService = inject(CategoriaProductoService);

  errorMsg = signal('');
  cargando = signal(false);
  guardando = signal(false);
  intentoEnvio = signal(false);

  categorias = signal<CategoriaProductoModel[]>([]);
  producto = signal<ProductoModel | null>(null); // el que se modifica
  esEdicion = computed(() => this.producto() !== null);

  previewUrl = signal(''); // la imagen elegida: la guardada u otra de la galería. Es obligatoria

  private model = signal({
    nombre: '',
    descripcion: '',
    precio: null as number | null, // null = sin cargar
    costo_puntos: null as number | null, // opcional: sin cargar, no se puede canjear
    categoria_id: '',
    activo: true,
  });
  productoForm = form(this.model);

  categoria = computed(() => this.categorias().find((c) => c.id === this.model().categoria_id) ?? null);

  // Todo lo que impide guardar, en lenguaje claro
  faltantes = computed<string[]>(() => {
    const m = this.model();
    const nombre = m.nombre.trim().length;
    const faltan: string[] = [];

    if (nombre < 2 || nombre > 100) faltan.push('Nombre: entre 2 y 100 caracteres');
    if (m.descripcion.trim().length > 300) faltan.push('Descripción: como máximo 300 caracteres');
    if (!m.categoria_id) faltan.push('Elegí una categoría');
    if (!((m.precio ?? 0) > 0)) faltan.push('Precio: mayor a 0');
    if (m.costo_puntos !== null && (!Number.isInteger(m.costo_puntos) || m.costo_puntos <= 0)) {
      faltan.push('Puntos: un entero mayor a 0, o vacío si no se canjea');
    }
    if (!this.previewUrl()) faltan.push('Elegí una imagen');
    return faltan;
  });

  // Cambios sin guardar: se compara con una "foto" de cuando se abrió la pantalla
  private estado = computed(() => JSON.stringify([this.model(), this.previewUrl()]));
  private estadoInicial = signal(this.estado());

  async ngOnInit() {
    this.cargando.set(true);
    try {
      const [categorias, productos] = await Promise.all([this.categoriaService.getAll(), this.productoService.getAll()]);
      this.categorias.set(categorias);

      const id = this.route.snapshot.queryParamMap.get('id');
      if (id) this.cargarProducto(productos.find((p) => p.id === id));
    } catch (e: any) {
      this.errorMsg.set(e?.message ?? 'No se pudo cargar el producto');
    } finally {
      this.estadoInicial.set(this.estado());
      this.cargando.set(false);
    }
  }

  private cargarProducto(producto: ProductoModel | undefined) {
    if (!producto) throw new Error('El producto no existe');

    this.producto.set(producto);
    this.previewUrl.set(producto.imagen_url);
    this.model.set({
      nombre: producto.nombre,
      descripcion: producto.descripcion ?? '',
      precio: producto.precio,
      costo_puntos: producto.costo_puntos,
      categoria_id: producto.categoria_id,
      activo: producto.activo,
    });
  }

  // canDeactivate: si hay cambios sin guardar, se pide confirmación antes de salir
  puedeSalir(): boolean {
    return confirmarDescartar(this.estado() !== this.estadoInicial());
  }

  async guardar(event: Event) {
    event.preventDefault();
    this.errorMsg.set('');
    this.intentoEnvio.set(true);
    if (this.faltantes().length > 0 || this.guardando()) return;

    this.guardando.set(true);
    try {
      const m = this.model();
      const producto = this.producto();
      const datos = {
        ...m,
        nombre: m.nombre.trim(),
        descripcion: m.descripcion.trim() || null,
        precio: m.precio!, // faltantes ya controló que esté cargado
        imagen_url: this.previewUrl(),
      };

      if (producto) await this.productoService.modificar(producto.id, datos);
      else await this.productoService.crear(datos);

      this.estadoInicial.set(this.estado()); // ya se guardó: salir no es perder cambios
      this.router.navigate(['/admin/productos']);
    } catch (e: any) {
      this.errorMsg.set(e?.message ?? 'No se pudo guardar el producto');
    } finally {
      this.guardando.set(false);
    }
  }
}
