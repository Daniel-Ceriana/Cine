import { HttpClient } from '@angular/common/http';
import { Service, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { SupabaseService } from './supabase-service';
import { ButacaOcupada, OcupacionButaca } from '../modelos/compra-model';

// Migración a NestJS: la ocupación que ve el admin ya sale de la API. Lo que usa la compra (getOcupadas y el tiempo real) sigue
// en Supabase y no se llama hasta la P5e.
@Service()
export class ButacaService {
  private http = inject(HttpClient);
  private supabase = inject(SupabaseService);

  // Butacas ocupadas de una función SIN datos de quien las compró (función SQL butacas_ocupadas): es lo que ve el cliente.
  // La función ya descarta las reservas vencidas.
  async getOcupadas(funcionId: string): Promise<ButacaOcupada[]> {
    const { data, error } = await this.supabase.client.rpc('butacas_ocupadas', { p_funcion_id: funcionId });
    if (error) throw error;
    return data as ButacaOcupada[];
  }

  // Butacas reservadas o vendidas de una función, con los datos de quien las compró (solo admin). Sale de la API, que ya
  // descarta las reservas vencidas.
  getOcupacion(funcionId: string): Promise<OcupacionButaca[]> {
    return firstValueFrom(this.http.get<OcupacionButaca[]>(`/api/admin/funciones/${funcionId}/ocupacion`));
  }

  // Tiempo real (Supabase Realtime, broadcast): un trigger de la base emite un mensaje cada vez que cambia una butaca
  // de esta función, por un canal privado. El mensaje no trae datos de la compra: solo avisa y la pantalla vuelve a pedir
  // la lista. Devuelve una función para cancelar la suscripción (hay que llamarla al salir de la pantalla).
  suscribirCambios(funcionId: string, alCambiar: () => void): () => void {
    const canal = this.supabase.client
      .channel(`butacas:${funcionId}`, { config: { private: true } })
      .on('broadcast', { event: 'cambio' }, () => alCambiar())
      .subscribe();

    return () => {
      this.supabase.client.removeChannel(canal);
    };
  }
}
