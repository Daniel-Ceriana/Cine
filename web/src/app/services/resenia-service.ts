import { HttpClient } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { MiPelicula, PuntuacionPelicula, ReseniasDePelicula } from '../modelos/resenia-model';

@Service()
export class ReseniaService {
  private http = inject(HttpClient);

  // El promedio, las reseñas y, con sesión, la propia y si puede reseñar
  getDePelicula(peliculaId: string): Promise<ReseniasDePelicula> {
    return firstValueFrom(this.http.get<ReseniasDePelicula>(`/api/peliculas/${peliculaId}/resenias`));
  }

  // Promedio y cantidad de todas las películas que tienen reseñas, por id de película (para la cartelera)
  async getPuntuaciones(): Promise<Map<string, PuntuacionPelicula>> {
    const lista = await firstValueFrom(this.http.get<PuntuacionPelicula[]>('/api/puntuaciones'));
    return new Map(lista.map((p) => [p.pelicula_id, p]));
  }

  // Crea la reseña de la cuenta o modifica la que ya tenía
  async guardar(peliculaId: string, estrellas: number, comentario: string): Promise<void> {
    await firstValueFrom(this.http.put(`/api/peliculas/${peliculaId}/mi-resenia`, { estrellas, comentario }));
  }

  async eliminar(peliculaId: string): Promise<void> {
    await firstValueFrom(this.http.delete(`/api/peliculas/${peliculaId}/mi-resenia`));
  }

  // Las películas que vio la cuenta, con su reseña si hizo una
  getMisPeliculas(): Promise<MiPelicula[]> {
    return firstValueFrom(this.http.get<MiPelicula[]>('/api/usuarios/yo/peliculas'));
  }
}
