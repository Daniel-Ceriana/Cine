import { Component, inject, signal, computed, OnInit } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { form, FormField } from '@angular/forms/signals';
import { ConfirmarSalida, confirmarDescartar } from '../../../guards/salida-guard';
import { CuponService } from '../../../services/cupon-service';
import { CuponModel, CuponPayload } from '../../../modelos/cupon-model';

const VACIO = {
  nombre: '',
  edad_min: null as number | null,
  edad_max: null as number | null, // null = sin tope
  porcentaje: null as number | null,
};

// Administración de cupones. Hay dos clases:
//  * Primera compra: es único (siempre hay uno) y solo se le cambia el porcentaje o se lo activa/desactiva.
//  * Por rango de edad: se pueden crear varios (ej.: 60% para mayores de 50).
// Al comprar, el sistema aplica solo el de mayor descuento que le corresponda a la cuenta.
@Component({
  imports: [FormField, NgTemplateOutlet],
  selector: 'app-cupones',
  styleUrls: ['../estilosAdmin/lista-admin.css', './cupones.css'],
  templateUrl: './cupones.html',
})
export class Cupones implements OnInit, ConfirmarSalida {
  private cuponService = inject(CuponService);

  cupones = signal<CuponModel[]>([]);
  cargando = signal(true);
  guardando = signal(false);
  errorMsg = signal('');

  // ---- Alta y modificación (en el mismo renglón de la lista) ----
  // id del cupón que se modifica, 'nuevo' o null si no hay nada abierto
  editando = signal<string | null>(null);
  intentoEnvio = signal(false);
  private model = signal({ ...VACIO });
  cuponForm = form(this.model);
  private estadoInicial = signal('');

  private original = computed(() => this.cupones().find((c) => c.id === this.editando()) ?? null);
  // El de primera compra no tiene nombre ni edades para cambiar
  esPrimera = computed(() => this.original()?.tipo === 'primera_compra');

  faltantes = computed<string[]>(() => {
    const m = this.model();
    const faltan: string[] = [];

    if (!((m.porcentaje ?? 0) > 0) || m.porcentaje! > 100) faltan.push('Descuento: un porcentaje entre 1 y 100');
    if (this.esPrimera()) return faltan;

    if (!m.nombre.trim()) faltan.push('Ingresá un nombre');
    if (!esEdad(m.edad_min)) faltan.push(`Edad desde: un número entero entre 0 y ${EDAD_MAXIMA}`);
    if (m.edad_max !== null) {
      if (!esEdad(m.edad_max)) faltan.push(`Edad hasta: un número entero entre 0 y ${EDAD_MAXIMA}, o vacío si no tiene tope`);
      else if (m.edad_max < (m.edad_min ?? 0)) faltan.push('La edad "hasta" no puede ser menor que "desde"');
    }
    return faltan;
  });

  // Otros cupones activos que comparten alguna edad con el que se está cargando. Se avisa, pero se puede guardar
  superpuestos = computed(() => {
    const { edad_min, edad_max } = this.model();
    if (this.esPrimera() || edad_min === null) return '';

    return this.cupones()
      .filter((c) => c.tipo === 'rango_edad' && c.activo && c.id !== this.editando())
      .filter((c) => edad_min <= (c.edad_max ?? Infinity) && c.edad_min! <= (edad_max ?? Infinity))
      .map((c) => c.nombre)
      .join(', ');
  });

  async ngOnInit() {
    try {
      await this.cargar();
    } catch (e: any) {
      this.errorMsg.set(e?.message ?? 'No se pudieron cargar los cupones');
    } finally {
      this.cargando.set(false);
    }
  }

  private async cargar() {
    this.cupones.set(await this.cuponService.getAll());
  }

  // '51 años en adelante' / 'De 18 a 25 años'
  aQuien(c: CuponModel): string {
    if (c.tipo === 'primera_compra') return 'Cuentas que todavía no pagaron ninguna compra';
    return c.edad_max === null ? `${c.edad_min} años en adelante` : `De ${c.edad_min} a ${c.edad_max} años`;
  }

  // canDeactivate: si hay un cupón abierto con cambios, se pide confirmación antes de salir
  puedeSalir(): boolean {
    return confirmarDescartar(this.editando() !== null && JSON.stringify(this.model()) !== this.estadoInicial());
  }

  // Abre un cupón (o uno nuevo). Si había otro abierto con cambios, primero confirma que se descarten
  abrir(cupon: CuponModel | null) {
    if (!this.puedeSalir()) return;

    this.model.set(
      cupon
        ? { nombre: cupon.nombre, edad_min: cupon.edad_min, edad_max: cupon.edad_max, porcentaje: cupon.porcentaje }
        : { ...VACIO },
    );
    this.estadoInicial.set(JSON.stringify(this.model()));
    this.intentoEnvio.set(false);
    this.errorMsg.set('');
    this.editando.set(cupon?.id ?? 'nuevo');
  }

  cerrar() {
    this.editando.set(null);
  }

  guardarCupon(event: Event) {
    event.preventDefault();
    this.intentoEnvio.set(true);
    if (this.faltantes().length > 0) return;

    const m = this.model();
    const original = this.original();
    const datos: CuponPayload = {
      ...m,
      nombre: m.nombre.trim(),
      porcentaje: m.porcentaje!, // faltantes ya controló que esté cargado
      tipo: original?.tipo ?? 'rango_edad',
      activo: original?.activo ?? true,
    };

    return this.guardar(async () => {
      if (original) await this.cuponService.modificar(original.id, datos);
      else await this.cuponService.crear(datos);
      this.cerrar();
    });
  }

  alternarActivo(cupon: CuponModel) {
    const { id, created_at, ...datos } = cupon;
    return this.guardar(async () => {
      await this.cuponService.modificar(id, { ...datos, activo: !cupon.activo });
    });
  }

  eliminar(cupon: CuponModel) {
    if (!confirm(`¿Eliminar el cupón ${cupon.nombre}?\n\nLas compras que ya lo usaron conservan su descuento.`)) return;
    return this.guardar(() => this.cuponService.eliminar(cupon.id));
  }

  // Ejecuta un cambio, muestra el error si falla y recarga la lista para ver lo que quedó guardado
  private async guardar(cambio: () => Promise<void>) {
    this.errorMsg.set('');
    this.guardando.set(true);
    try {
      await cambio();
      await this.cargar();
    } catch (e: any) {
      this.errorMsg.set(e?.message ?? 'No se pudo guardar el cupón');
    } finally {
      this.guardando.set(false);
    }
  }
}

const EDAD_MAXIMA = 120;

function esEdad(n: number | null): boolean {
  return Number.isInteger(n) && n! >= 0 && n! <= EDAD_MAXIMA;
}
