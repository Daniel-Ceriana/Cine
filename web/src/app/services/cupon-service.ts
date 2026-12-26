import { HttpClient } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { CuponModel, CuponPayload } from '../modelos/cupon-model';

@Service()
export class CuponService {
  private http = inject(HttpClient);

  // Primero el de primera compra y después los de edad, del menor al mayor
  getAll(): Promise<CuponModel[]> {
    return firstValueFrom(this.http.get<CuponModel[]>('/api/admin/cupones'));
  }

  crear(payload: CuponPayload): Promise<CuponModel> {
    return firstValueFrom(this.http.post<CuponModel>('/api/admin/cupones', payload));
  }

  modificar(id: string, payload: CuponPayload): Promise<CuponModel> {
    return firstValueFrom(this.http.put<CuponModel>(`/api/admin/cupones/${id}`, payload));
  }

  // Las compras que ya lo usaron conservan su descuento: cada una guarda el nombre y el porcentaje que se aplicó
  async eliminar(id: string): Promise<void> {
    await firstValueFrom(this.http.delete(`/api/admin/cupones/${id}`));
  }
}
