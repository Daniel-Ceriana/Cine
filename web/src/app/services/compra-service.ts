import { HttpClient } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { CompraDetalle } from '../modelos/compra-model';

// Las compras ya hechas. La compra en curso está en reserva-service.ts.
@Service()
export class CompraService {
  private http = inject(HttpClient);

  // Las de quien tiene la sesión iniciada (también las canceladas), de la más nueva a la más vieja
  getMias(): Promise<CompraDetalle[]> {
    return firstValueFrom(this.http.get<CompraDetalle[]>('/api/usuarios/yo/compras'));
  }

  // Hasta N horas antes de la función: el total vuelve como crédito
  cancelar(id: string): Promise<CompraDetalle> {
    return firstValueFrom(this.http.post<CompraDetalle>(`/api/usuarios/yo/compras/${id}/cancelar`, {}));
  }

  // Quien compró sin cuenta recupera su entrada. Si algo no coincide, el error es siempre el mismo.
  buscarEntrada(codigo: string, email: string): Promise<CompraDetalle> {
    return firstValueFrom(this.http.post<CompraDetalle>('/api/entradas/buscar', { codigo, email }));
  }
}
