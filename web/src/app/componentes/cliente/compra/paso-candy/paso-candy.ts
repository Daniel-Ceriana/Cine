import { Component, computed, inject, input } from '@angular/core';
import { ComboConItems } from '../../../../modelos/combo-model';
import { CategoriaConProductos, ProductoModel } from '../../../../modelos/producto-model';
import { PesosPipe } from '../../../../pipes/comunes/pesos.pipe';
import { PuntosPipe } from '../../../../pipes/puntos/puntos.pipes';
import { Auth } from '../../../../services/auth';
import { CompraEnCurso } from '../../../../services/compra-en-curso';

// Un renglón de la lista: un combo y un producto se muestran y se eligen igual
interface Renglon {
  id: string;
  tipo: 'combo' | 'producto';
  nombre: string;
  descripcion: string | null;
  imagen: string;
  precio: number;
  ahorro: number;
  puntos: number | null;
  destacado: boolean;
}

// Paso opcional: sumar combos y productos. Con qué se paga cada cosa (dinero o puntos) se elige después, en el pago.
@Component({
  selector: 'app-paso-candy',
  imports: [PesosPipe, PuntosPipe],
  styleUrl: './paso-candy.css',
  templateUrl: './paso-candy.html',
})
export class PasoCandy {
  private compra = inject(CompraEnCurso);
  private auth = inject(Auth);

  combos = input.required<ComboConItems[]>();
  catalogo = input.required<CategoriaConProductos[]>();
  maxUnidades = input.required<number>();

  conCuenta = this.auth.haySesion;

  secciones = computed<{ titulo: string; renglones: Renglon[] }[]>(() =>
    [
      { titulo: 'Combos', renglones: this.combos().map(deCombo) },
      ...this.catalogo().map((c) => ({ titulo: c.nombre, renglones: c.productos.map(deProducto) })),
    ].filter((s) => s.renglones.length > 0),
  );

  private cantidades = computed(() => {
    const { combos, productos } = this.compra.eleccion();
    return new Map([...combos.map((c) => [c.combo_id, c.cantidad] as const), ...productos.map((p) => [p.producto_id, p.cantidad] as const)]);
  });

  cantidadDe = (r: Renglon): number => this.cantidades().get(r.id) ?? 0;

  cambiar(r: Renglon, diferencia: 1 | -1) {
    const cantidad = this.cantidadDe(r) + diferencia;
    if (cantidad < 0 || cantidad > this.maxUnidades()) return;
    const { combos, productos } = this.compra.eleccion();
    this.compra.elegir(
      r.tipo === 'combo'
        ? { combos: conCantidad(combos, { combo_id: r.id, cantidad }, (c) => c.combo_id) }
        : { productos: conCantidad(productos, { producto_id: r.id, cantidad }, (p) => p.producto_id) },
    );
  }
}

function deCombo(c: ComboConItems): Renglon {
  const suelto = c.combo_items.reduce((suma, i) => suma + i.cantidad * i.productos.precio, 0);
  return {
    id: c.id,
    tipo: 'combo',
    nombre: c.nombre,
    descripcion: c.combo_items.map((i) => `${i.cantidad} × ${i.productos.nombre}`).join(' + '),
    imagen: c.imagen_url,
    precio: c.precio,
    ahorro: Math.max(0, suelto - c.precio),
    puntos: null,
    destacado: c.destacado,
  };
}

const deProducto = (p: ProductoModel): Renglon => ({
  id: p.id,
  tipo: 'producto',
  nombre: p.nombre,
  descripcion: p.descripcion,
  imagen: p.imagen_url,
  precio: p.precio,
  ahorro: 0,
  puntos: p.costo_puntos,
  destacado: false,
});

// La lista con ese renglón cambiado, agregado al final si no estaba, o sin él si quedó en 0
function conCantidad<T extends { cantidad: number }>(lista: T[], item: T, id: (x: T) => string): T[] {
  const esta = lista.some((x) => id(x) === id(item));
  return (esta ? lista.map((x) => (id(x) === id(item) ? item : x)) : [...lista, item]).filter((x) => x.cantidad > 0);
}
