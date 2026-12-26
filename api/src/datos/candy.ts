// Candy, combos y cupones de prueba: los aprobados en docs/backend/seleccion_datos_base.md. Las imágenes son las de web/public.

export const CATEGORIAS = ['Pochoclos', 'Bebidas', 'Golosinas'];

export const PRODUCTOS: {
  nombre: string;
  descripcion: string;
  categoria: string;
  precio: number;
  costo_puntos: number | null;
  imagen: string;
}[] = [
  { nombre: 'Pochoclos chicos', descripcion: 'Porción individual de pochoclos salados.', categoria: 'Pochoclos', precio: 4500, costo_puntos: 600, imagen: 'pochoclos' },
  { nombre: 'Pochoclos medianos', descripcion: 'Ideal para compartir de a dos.', categoria: 'Pochoclos', precio: 6500, costo_puntos: null, imagen: 'pochoclos' },
  { nombre: 'Pochoclos grandes', descripcion: 'El balde clásico del cine.', categoria: 'Pochoclos', precio: 8500, costo_puntos: null, imagen: 'pochoclos' },
  { nombre: 'Gaseosa', descripcion: 'Vaso de 500 cc, con hielo.', categoria: 'Bebidas', precio: 3500, costo_puntos: 400, imagen: 'gaseosa' },
  { nombre: 'Agua mineral', descripcion: 'Botella de 500 cc.', categoria: 'Bebidas', precio: 2500, costo_puntos: null, imagen: 'agua' },
  { nombre: 'Chocolate', descripcion: 'Barra de chocolate con leche.', categoria: 'Golosinas', precio: 2800, costo_puntos: null, imagen: 'chocolate' },
  { nombre: 'Alfajor', descripcion: 'Alfajor triple de dulce de leche.', categoria: 'Golosinas', precio: 2000, costo_puntos: 300, imagen: 'alfajor' },
  { nombre: 'Caramelos', descripcion: 'Bolsita de caramelos surtidos.', categoria: 'Golosinas', precio: 1800, costo_puntos: null, imagen: 'caramelos' },
];

export const COMBOS: {
  nombre: string;
  descripcion: string;
  precio: number;
  destacado: boolean;
  imagen: string;
  items: [producto: string, cantidad: number][];
}[] = [
  {
    nombre: 'Combo Clásico',
    descripcion: 'Lo de siempre, para uno.',
    precio: 9000,
    destacado: false,
    imagen: 'clasico',
    items: [['Pochoclos medianos', 1], ['Gaseosa', 1]],
  },
  {
    nombre: 'Combo Pareja',
    descripcion: 'Un balde grande y dos bebidas para compartir.',
    precio: 14_000,
    destacado: true,
    imagen: 'pareja',
    items: [['Pochoclos grandes', 1], ['Gaseosa', 2]],
  },
  {
    nombre: 'Combo Dulce',
    descripcion: 'Salado y dulce en la misma función.',
    precio: 8000,
    destacado: false,
    imagen: 'dulce',
    items: [['Pochoclos chicos', 1], ['Alfajor', 1], ['Agua mineral', 1]],
  },
];

export const DIAS_2X1 = [2, 3]; // martes y miércoles
