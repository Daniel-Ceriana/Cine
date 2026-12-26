import { HttpClient } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { ComboConItems, ComboPayload } from '../modelos/combo-model';

// Los combos vienen con los productos que incluyen (y el estado de cada uno, para saber si se pueden vender)
@Service()
export class ComboService {
  private http = inject(HttpClient);

  // Para el admin: todos los combos, activos o no
  getAll(): Promise<ComboConItems[]> {
    return firstValueFrom(this.http.get<ComboConItems[]>('/api/admin/combos'));
  }

  // Para el cliente: combos activos cuyos productos (y categorías) también están activos, con los destacados primero
  getActivos(): Promise<ComboConItems[]> {
    return firstValueFrom(this.http.get<ComboConItems[]>('/api/combos'));
  }

  // Crea (id null) o modifica un combo con sus productos, todo junto
  guardar(id: string | null, payload: ComboPayload): Promise<ComboConItems> {
    return firstValueFrom(
      id === null
        ? this.http.post<ComboConItems>('/api/admin/combos', payload)
        : this.http.put<ComboConItems>(`/api/admin/combos/${id}`, payload),
    );
  }

  // La API recibe el combo completo: se manda igual, con el estado cambiado
  async cambiarActivo(combo: ComboConItems, activo: boolean): Promise<void> {
    const { id, created_at, orden, combo_items, ...datos } = combo;
    const items = combo_items.map(({ producto_id, cantidad }) => ({ producto_id, cantidad }));
    await this.guardar(id, { ...datos, activo, items });
  }

  // Todos los combos, en el orden nuevo
  async ordenar(ids: string[]): Promise<void> {
    await firstValueFrom(this.http.put('/api/admin/combos/orden', { ids }));
  }

  async eliminar(id: string): Promise<void> {
    await firstValueFrom(this.http.delete(`/api/admin/combos/${id}`));
  }
}
