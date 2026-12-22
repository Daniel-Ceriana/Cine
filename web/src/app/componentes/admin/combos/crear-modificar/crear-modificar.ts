import { Component, inject, signal, computed, OnInit } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { form, FormField } from '@angular/forms/signals';
import { ConfirmarSalida, confirmarDescartar } from '../../../../guards/salida-guard';
import { ComboService } from '../../../../services/combo-service';
import { ProductoService } from '../../../../services/producto-service';
import { ProductoModel } from '../../../../modelos/producto-model';
import { ComboConItems } from '../../../../modelos/combo-model';
import { siguienteOrden } from '../../../../utilidades/ordenar';
import { SelectorImagen } from '../../generico/selector-imagen/selector-imagen';
import { PesosPipe } from '../../../../pipes/comunes/pesos.pipe';

// Un renglón del combo: qué producto y cuántas unidades
interface RenglonCombo {
  producto_id: string; // '' = sin elegir
  cantidad: number;
}

// Crear o modificar un combo. Al costado, la cuenta: cuánto vale lo que incluye y cuánto ahorra el cliente
@Component({
  imports: [FormField, RouterLink, SelectorImagen, PesosPipe],
  selector: 'app-crear-modificar-combo',
  styleUrls: ['../../estilosAdmin/form-admin.css', './crear-modificar.css'],
  templateUrl: './crear-modificar.html',
})
export class CrearModificarCombo implements OnInit, ConfirmarSalida {
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private comboService = inject(ComboService);
  private productoService = inject(ProductoService);

  errorMsg = signal('');
  cargando = signal(false);
  guardando = signal(false);
  intentoEnvio = signal(false);

  private combos = signal<ComboConItems[]>([]); // para saber qué lugar le toca a uno nuevo
  combo = signal<ComboConItems | null>(null); // el que se modifica
  esEdicion = computed(() => this.combo() !== null);

  productos = signal<ProductoModel[]>([]);
  renglones = signal<RenglonCombo[]>([{ producto_id: '', cantidad: 1 }]);
  entradas = signal(1);

  // La imagen es obligatoria: al modificar alcanza con la que ya tenía, al crear hay que elegir una
  archivo = signal<File | null>(null);
  previewUrl = signal('');

  // Precio de entrada de referencia (la función por venir más barata). null = no hay funciones cargadas
  precioEntrada = signal<number | null>(null);

  private model = signal({
    nombre: '',
    descripcion: '',
    precio: null as number | null, // null = sin cargar
    activo: true,
    destacado: false,
  });
  comboForm = form(this.model);

  // ---- La cuenta ----
  // Los productos elegidos con su precio, para el detalle del resumen
  detalle = computed(() =>
    this.renglones().flatMap((r) => {
      const producto = this.productos().find((p) => p.id === r.producto_id);
      return producto ? [{ nombre: producto.nombre, cantidad: r.cantidad, total: producto.precio * r.cantidad }] : [];
    }),
  );
  valorEntradas = computed(() => this.entradas() * (this.precioEntrada() ?? 0));
  valorSuelto = computed(() => this.detalle().reduce((suma, d) => suma + d.total, 0) + this.valorEntradas());
  // Positivo: lo que ahorra el cliente. Negativo: el combo sale más caro que comprar por separado
  ahorro = computed(() => this.valorSuelto() - (this.model().precio ?? 0));

  // Todo lo que impide guardar, en lenguaje claro
  faltantes = computed<string[]>(() => {
    const m = this.model();
    const nombre = m.nombre.trim().length;
    const ids = this.renglones().map((r) => r.producto_id);
    const faltan: string[] = [];

    if (nombre < 2 || nombre > 100) faltan.push('Nombre: entre 2 y 100 caracteres');
    if (m.descripcion.trim().length > 300) faltan.push('Descripción: como máximo 300 caracteres');
    if (ids.length === 0) faltan.push('Agregá al menos un producto');
    else if (ids.includes('')) faltan.push('Elegí el producto de cada renglón, o quitá los vacíos');
    if (!((m.precio ?? 0) > 0)) faltan.push('Precio: mayor a 0');
    if (!this.previewUrl()) faltan.push('Elegí una imagen');
    return faltan;
  });

  // Cambios sin guardar: se compara con una "foto" de cuando se abrió la pantalla
  private estado = computed(() =>
    JSON.stringify([this.model(), this.entradas(), this.renglones(), this.previewUrl()]),
  );
  private estadoInicial = signal(this.estado());

  async ngOnInit() {
    this.cargando.set(true);
    try {
      const [productos, combos, referencia] = await Promise.all([
        this.productoService.getAll(),
        this.comboService.getAll(),
        this.comboService.getPrecioEntradaReferencia().catch(() => null),
      ]);
      this.productos.set(productos);
      this.combos.set(combos);
      this.precioEntrada.set(referencia);

      const id = this.route.snapshot.queryParamMap.get('id');
      if (id) this.cargarCombo(id);
    } catch (e: any) {
      this.errorMsg.set(e?.message ?? 'No se pudo cargar el combo');
    } finally {
      this.estadoInicial.set(this.estado());
      this.cargando.set(false);
    }
  }

  private cargarCombo(id: string) {
    const combo = this.combos().find((c) => c.id === id);
    if (!combo) throw new Error('El combo no existe');

    this.combo.set(combo);
    this.entradas.set(combo.cantidad_entradas);
    this.renglones.set(combo.combo_items.map((i) => ({ producto_id: i.producto_id, cantidad: i.cantidad })));
    this.previewUrl.set(combo.imagen_url);
    this.model.set({
      nombre: combo.nombre,
      descripcion: combo.descripcion ?? '',
      precio: combo.precio,
      activo: combo.activo,
      destacado: combo.destacado,
    });
  }

  // ---- Productos del combo ----
  agregarRenglon() {
    this.renglones.update((r) => [...r, { producto_id: '', cantidad: 1 }]);
  }

  quitarRenglon(indice: number) {
    this.renglones.update((r) => r.filter((_, i) => i !== indice));
  }

  elegirProducto(indice: number, producto_id: string) {
    this.renglones.update((r) => r.map((x, i) => (i === indice ? { ...x, producto_id } : x)));
  }

  cambiarCantidad(indice: number, cantidad: number) {
    this.renglones.update((r) => r.map((x, i) => (i === indice ? { ...x, cantidad } : x)));
  }

  // Un producto va en un solo renglón (con su cantidad): el que ya está en otro no se puede volver a elegir
  usadoEnOtro(productoId: string, indice: number): boolean {
    return this.renglones().some((r, i) => i !== indice && r.producto_id === productoId);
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
      const archivo = this.archivo();
      const combo = this.combo();

      await this.comboService.guardar(
        combo?.id ?? null,
        {
          ...m,
          nombre: m.nombre.trim(),
          descripcion: m.descripcion.trim() || null,
          precio: m.precio!, // faltantes ya controló que esté cargado
          cantidad_entradas: this.entradas(),
          imagen_url: archivo ? await this.comboService.subirImagen(archivo) : combo!.imagen_url,
          orden: combo?.orden ?? siguienteOrden(this.combos()), // uno nuevo va al final; se mueve desde el listado
        },
        this.renglones(),
      );

      this.estadoInicial.set(this.estado()); // ya se guardó: salir no es perder cambios
      this.router.navigate(['/admin/combos']);
    } catch (e: any) {
      this.errorMsg.set(e?.message ?? 'No se pudo guardar el combo');
    } finally {
      this.guardando.set(false);
    }
  }
}
