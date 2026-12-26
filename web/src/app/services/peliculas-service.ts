import { HttpClient } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { ResumenCancelacion } from '../modelos/funcion-model';
import { Genero, PeliculaConGeneros, PeliculaPayload } from '../modelos/pelicula-model';
import { SupabaseService } from './supabase-service';

// Las películas salen de la API. Las rutas públicas solo muestran las activas; las de /admin, todas (y piden rol admin).
@Service()
export class PeliculaService {
  private http = inject(HttpClient);
  private supabase = inject(SupabaseService);

  getAll(soloActivas = false): Promise<PeliculaConGeneros[]> {
    return firstValueFrom(this.http.get<PeliculaConGeneros[]>(soloActivas ? '/api/peliculas' : '/api/admin/peliculas'));
  }

  // La ficha que ve el cliente: una película inactiva da error, como si no existiera
  getByIdConGeneros(id: string): Promise<PeliculaConGeneros> {
    return firstValueFrom(this.http.get<PeliculaConGeneros>(`/api/peliculas/${id}`));
  }

  getGeneros(): Promise<Genero[]> {
    return firstValueFrom(this.http.get<Genero[]>('/api/generos'));
  }

  // Las más vendidas de los últimos `dias` días, de mayor a menor. Solo las que siguen activas.
  getMasVendidas(dias = 30, limite = 3): Promise<PeliculaConGeneros[]> {
    return firstValueFrom(this.http.get<PeliculaConGeneros[]>('/api/peliculas/mas-vendidas', { params: { dias, limite } }));
  }

  // ---- Administración ----

  // Para modificarla: también si está inactiva
  getParaAdmin(id: string): Promise<PeliculaConGeneros> {
    return firstValueFrom(this.http.get<PeliculaConGeneros>(`/api/admin/peliculas/${id}`));
  }

  // Qué funciones se cancelarían (y cómo se compensa) si el estreno se posterga a esta fecha
  resumenPostergarEstreno(id: string, nuevaFecha: string): Promise<ResumenCancelacion> {
    return firstValueFrom(
      this.http.get<ResumenCancelacion>(`/api/admin/peliculas/${id}/postergacion`, { params: { fecha: nuevaFecha } }),
    );
  }

  crear(payload: PeliculaPayload): Promise<PeliculaConGeneros> {
    return firstValueFrom(this.http.post<PeliculaConGeneros>('/api/admin/peliculas', payload));
  }

  modificar(id: string, payload: PeliculaPayload): Promise<PeliculaConGeneros> {
    return firstValueFrom(this.http.put<PeliculaConGeneros>(`/api/admin/peliculas/${id}`, payload));
  }

  // ---- Pendiente de migrar (P5f) ----

  // Nombre y póster de varias películas a la vez, para "Mis películas" del perfil. Hoy no se llama: esa pestaña muestra el
  // aviso de mudanza.
  async getResumenPorIds(ids: string[]): Promise<{ id: string; nombre: string; imagen_url: string }[]> {
    const { data, error } = await this.supabase.client.from('peliculas').select('id, nombre, imagen_url').in('id', ids);

    if (error) throw error;
    return data as { id: string; nombre: string; imagen_url: string }[];
  }
}
