import { HttpClient } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { SalaConFunciones, SalaModel, SalaPayload } from '../modelos/sala-model';

// Administración de las salas. Las reglas (número repetido, formato con funciones por venir, no eliminar una sala con
// historial) las controla la API, y sus errores ya vienen explicados.
@Service()
export class SalaService {
  private http = inject(HttpClient);

  // Todas las salas con la cantidad de funciones
  getConFunciones(): Promise<SalaConFunciones[]> {
    return firstValueFrom(this.http.get<SalaConFunciones[]>('/api/admin/salas'));
  }

  crear(payload: SalaPayload): Promise<SalaModel> {
    return firstValueFrom(this.http.post<SalaModel>('/api/admin/salas', payload));
  }

  modificar(id: string, payload: SalaPayload): Promise<SalaModel> {
    return firstValueFrom(this.http.put<SalaModel>(`/api/admin/salas/${id}`, payload));
  }

  async eliminar(id: string): Promise<void> {
    await firstValueFrom(this.http.delete(`/api/admin/salas/${id}`));
  }
}
