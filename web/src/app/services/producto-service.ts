import { HttpClient } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { CategoriaConProductos, ProductoModel, ProductoPayload } from '../modelos/producto-model';

@Service()
export class ProductoService {
  private http = inject(HttpClient);

  // Para el admin: todos los productos, activos o no
  getAll(): Promise<ProductoModel[]> {
    return firstValueFrom(this.http.get<ProductoModel[]>('/api/admin/productos'));
  }

  // Para el cliente (se usa en la compra de candy): solo productos activos de categorías activas,
  // agrupados por categoría y en el orden que definió el admin
  getCatalogoActivo(): Promise<CategoriaConProductos[]> {
    return firstValueFrom(this.http.get<CategoriaConProductos[]>('/api/candy'));
  }

  crear(payload: ProductoPayload): Promise<ProductoModel> {
    return firstValueFrom(this.http.post<ProductoModel>('/api/admin/productos', payload));
  }

  modificar(id: string, payload: ProductoPayload): Promise<ProductoModel> {
    return firstValueFrom(this.http.put<ProductoModel>(`/api/admin/productos/${id}`, payload));
  }

  // Todos los productos de una categoría, en el orden nuevo
  async ordenar(ids: string[]): Promise<void> {
    await firstValueFrom(this.http.put('/api/admin/productos/orden', { ids }));
  }

  async eliminar(id: string): Promise<void> {
    await firstValueFrom(this.http.delete(`/api/admin/productos/${id}`));
  }
}
