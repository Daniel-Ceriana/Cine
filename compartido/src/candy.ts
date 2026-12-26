// El candy tal como lo devuelve la API: categorías, productos y combos.

export interface CategoriaProducto {
  id: string;
  nombre: string;
  orden: number; // el número más bajo se muestra primero
  activa: boolean;
  created_at: string;
}

export interface Producto {
  id: string;
  categoria_id: string;
  nombre: string;
  descripcion: string | null;
  precio: number;
  costo_puntos: number | null; // puntos que cuesta una unidad al canjearla (null = no se puede canjear)
  imagen_url: string;
  orden: number; // dentro de su categoría
  activo: boolean;
  created_at: string;
}

// Una categoría con sus productos, para mostrar el catálogo agrupado
export interface CategoriaConProductos extends CategoriaProducto {
  productos: Producto[];
}

// Un producto dentro de un combo
export interface ComboItem {
  producto_id: string;
  cantidad: number;
  productos: {
    nombre: string;
    precio: number;
    activo: boolean;
    categorias_producto: { activa: boolean };
  };
}

// Solo comida: las entradas se compran aparte
export interface Combo {
  id: string;
  nombre: string;
  descripcion: string | null;
  imagen_url: string;
  precio: number; // precio fijo: reemplaza el de los productos que incluye
  orden: number;
  activo: boolean;
  destacado: boolean; // los destacados se muestran primero en la compra
  created_at: string;
  combo_items: ComboItem[];
}
