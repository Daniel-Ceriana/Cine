import type { CategoriaProducto, Producto } from '@picture-house/compartido';

// Los tipos del candy son los mismos que usa la API (carpeta compartido/)
export type { CategoriaConProductos } from '@picture-house/compartido';
export type CategoriaProductoModel = CategoriaProducto;
export type ProductoModel = Producto;

// Lo que se manda al crear o modificar. El orden lo pone la API (al final de la lista) y se cambia aparte.
export type CategoriaProductoPayload = Omit<CategoriaProducto, 'id' | 'created_at' | 'orden'>;
export type ProductoPayload = Omit<Producto, 'id' | 'created_at' | 'orden'>;
