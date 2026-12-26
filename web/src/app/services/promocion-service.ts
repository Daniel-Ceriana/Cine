import { HttpClient } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import type { Promocion2x1 } from '@picture-house/compartido';
import { firstValueFrom } from 'rxjs';

// Qué días de la semana las funciones tienen 2x1 (0 = domingo ... 6 = sábado)
@Service()
export class PromocionService {
  private http = inject(HttpClient);

  // Siempre los 7 días, activos o no
  getDias(): Promise<Promocion2x1[]> {
    return firstValueFrom(this.http.get<Promocion2x1[]>('/api/promociones-2x1'));
  }

  cambiar(dia: number, activa: boolean): Promise<Promocion2x1> {
    return firstValueFrom(this.http.put<Promocion2x1>(`/api/admin/promociones-2x1/${dia}`, { activa }));
  }
}
