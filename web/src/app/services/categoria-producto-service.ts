import { HttpClient } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { CategoriaProductoModel, CategoriaProductoPayload } from '../modelos/producto-model';

// Administración de las categorías del candy. Las reglas (nombre repetido, no eliminar una con productos) las controla la API, y
// sus errores ya vienen explicados.
@Service()
export class CategoriaProductoService {
  private http = inject(HttpClient);

  // Por el orden que definió el admin
  getAll(): Promise<CategoriaProductoModel[]> {
    return firstValueFrom(this.http.get<CategoriaProductoModel[]>('/api/admin/categorias'));
  }

  crear(payload: CategoriaProductoPayload): Promise<CategoriaProductoModel> {
    return firstValueFrom(this.http.post<CategoriaProductoModel>('/api/admin/categorias', payload));
  }

  modificar(id: string, payload: CategoriaProductoPayload): Promise<CategoriaProductoModel> {
    return firstValueFrom(this.http.put<CategoriaProductoModel>(`/api/admin/categorias/${id}`, payload));
  }

  // Todas las categorías, en el orden nuevo
  async ordenar(ids: string[]): Promise<void> {
    await firstValueFrom(this.http.put('/api/admin/categorias/orden', { ids }));
  }

  async eliminar(id: string): Promise<void> {
    await firstValueFrom(this.http.delete(`/api/admin/categorias/${id}`));
  }
}
