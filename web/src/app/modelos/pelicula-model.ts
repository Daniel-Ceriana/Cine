import type { Pelicula } from '@picture-house/compartido';

// Los tipos del catálogo son los mismos que usa la API (carpeta compartido/)
export type { Genero } from '@picture-house/compartido';
export type PeliculaConGeneros = Pelicula;
export type PeliculaModel = Omit<Pelicula, 'generos'>;

// Lo que se manda al crear o modificar (id y created_at los pone la base). Los géneros van en el mismo pedido.
export type PeliculaPayload = Omit<PeliculaModel, 'id' | 'created_at'> & { genero_ids: number[] };

export interface PeliculaModelForm {
  nombre: string;
  sinopsis: string;
  duracion_minutos: number | null; // null = todavía sin cargar
  restriccion_edad: string;
  fecha_estreno: string;
  con_preventa: boolean; // solo del formulario: si está destildada se guardan 0 días y $ 0
  precio_preventa: number | null;
  dias_preventa: number | null;
  activa: boolean;
  destacada: boolean;
}
