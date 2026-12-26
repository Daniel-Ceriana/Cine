import { HttpClient } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { NotificacionModel } from '../modelos/notificacion-model';

// Las de quien tiene la sesión iniciada: la API saca la cuenta de la sesión, no se manda ningún id
@Service()
export class NotificacionService {
  private http = inject(HttpClient);

  // De la más nueva a la más vieja
  getMias(): Promise<NotificacionModel[]> {
    return firstValueFrom(this.http.get<NotificacionModel[]>('/api/usuarios/yo/notificaciones'));
  }

  async marcarLeida(id: string): Promise<void> {
    await firstValueFrom(this.http.put(`/api/usuarios/yo/notificaciones/${id}/leida`, null));
  }

  async marcarTodasLeidas(): Promise<void> {
    await firstValueFrom(this.http.put('/api/usuarios/yo/notificaciones/leidas', null));
  }
}
