import type { Funcion } from '@picture-house/compartido';
import { FuncionEntidad } from './funcion.entity.js';

// De la entidad (con sus relaciones cargadas) al JSON que ven las pantallas
export function aFuncion(f: FuncionEntidad): Funcion {
  return {
    id: f.id,
    pelicula_id: f.peliculaId,
    sala_id: f.salaId,
    serie_id: f.serieId,
    inicio: f.inicio.toISOString(),
    fin_bloqueo: f.finBloqueo.toISOString(),
    idioma: f.idioma,
    precio_base: f.precioBase,
    con_preventa: f.conPreventa,
    activa: f.activa,
    created_at: f.createdAt.toISOString(),
    peliculas: {
      nombre: f.pelicula.nombre,
      duracion_minutos: f.pelicula.duracionMinutos,
      imagen_url: f.pelicula.imagenUrl,
      fecha_estreno: f.pelicula.fechaEstreno,
      restriccion_edad: f.pelicula.restriccionEdad,
      precio_preventa: f.pelicula.precioPreventa,
      dias_preventa: f.pelicula.diasPreventa,
    },
    salas: { numero: f.sala.numero, nombre: f.sala.nombre, formato: f.sala.formato },
  };
}
