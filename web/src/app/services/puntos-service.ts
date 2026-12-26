import { HttpClient } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { MovimientoPuntos, RecompensaModel } from '../modelos/puntos-model';

@Service()
export class PuntosService {
  private http = inject(HttpClient);

  // Para el admin: activas o no
  getRecompensas(): Promise<RecompensaModel[]> {
    return firstValueFrom(this.http.get<RecompensaModel[]>('/api/admin/recompensas'));
  }

  // Cuántos puntos cuesta canjear una entrada (null si el canje está desactivado)
  async getCostoEntrada(): Promise<number | null> {
    const activas = await firstValueFrom(this.http.get<RecompensaModel[]>('/api/recompensas'));
    return activas.find((r) => r.tipo === 'entrada')?.costo_puntos ?? null;
  }

  async modificarRecompensa(id: string, cambios: { costo_puntos: number; activa: boolean }): Promise<void> {
    await firstValueFrom(this.http.put(`/api/admin/recompensas/${id}`, cambios));
  }

  // Historial de puntos de quien tiene la sesión iniciada, del más nuevo al más viejo
  getMovimientos(): Promise<MovimientoPuntos[]> {
    return firstValueFrom(this.http.get<MovimientoPuntos[]>('/api/usuarios/yo/puntos'));
  }
}
