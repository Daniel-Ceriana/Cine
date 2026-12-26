import { HttpClient } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { MovimientoCredito } from '../modelos/credito-model';

@Service()
export class CreditoService {
  private http = inject(HttpClient);

  // Historial de crédito de quien tiene la sesión iniciada, del más nuevo al más viejo
  getMovimientos(): Promise<MovimientoCredito[]> {
    return firstValueFrom(this.http.get<MovimientoCredito[]>('/api/usuarios/yo/credito'));
  }
}
