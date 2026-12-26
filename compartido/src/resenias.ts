export interface Resenia {
  id: string;
  autor: string; // 'Ana P.': el apellido completo no sale de la API
  estrellas: number; // de 1 a 5
  comentario: string | null;
  created_at: string;
}

// Todo lo que muestra la sección de reseñas de una película. "mia" y "puede_resenar" dependen de quién pregunta.
export interface ReseniasDePelicula {
  promedio: number | null; // con un decimal; null = todavía no hay reseñas
  cantidad: number;
  puede_resenar: boolean; // vio la película
  mia: Resenia | null;
  otras: Resenia[]; // de la más nueva a la más vieja
}

export interface PuntuacionPelicula {
  pelicula_id: string;
  promedio: number;
  cantidad: number;
}

// Una película que vio la cuenta, con la última función a la que fue y su reseña si hizo una
export interface MiPelicula {
  pelicula_id: string;
  nombre: string;
  imagen_url: string;
  ultima_funcion: string;
  estrellas: number | null; // null = no la reseñó
  comentario: string | null;
  resenia_fecha: string | null;
}
