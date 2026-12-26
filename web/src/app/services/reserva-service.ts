import { HttpClient } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { CalculoCompra, CompraDetalle, DatosComprador, EleccionCompra, Reserva } from '../modelos/compra-model';

// Los pedidos de la compra en curso. Los precios los pone siempre la API: acá solo viaja lo que se eligió.
@Service()
export class ReservaService {
  private http = inject(HttpClient);

  // Cuánto saldría, sin reservar nada
  calcular(funcion_id: string, butacas: string[], eleccion: EleccionCompra): Promise<CalculoCompra> {
    return firstValueFrom(this.http.post<CalculoCompra>('/api/reservas/calculo', { funcion_id, butacas, eleccion }));
  }

  crear(funcion_id: string, butacas: string[]): Promise<Reserva> {
    return firstValueFrom(this.http.post<Reserva>('/api/reservas', { funcion_id, butacas }));
  }

  // Cómo está la reserva, con la cuenta al día. También devuelve la entrada, si ya se pagó.
  ver(id: string): Promise<Reserva> {
    return firstValueFrom(this.http.get<Reserva>(`/api/reservas/${id}`));
  }

  // Con las mismas butacas y la reserva vencida, las vuelve a tomar
  cambiarButacas(id: string, butacas: string[]): Promise<Reserva> {
    return firstValueFrom(this.http.put<Reserva>(`/api/reservas/${id}/butacas`, { butacas }));
  }

  elegir(id: string, eleccion: EleccionCompra): Promise<Reserva> {
    return firstValueFrom(this.http.put<Reserva>(`/api/reservas/${id}`, eleccion));
  }

  // Pasa a la cuenta de quien inició sesión una reserva empezada sin cuenta
  pasarAMiCuenta(id: string): Promise<Reserva> {
    return firstValueFrom(this.http.post<Reserva>(`/api/reservas/${id}/cuenta`, {}));
  }

  // Pago simulado. La huella identifica la cuenta que se vio: si algo cambió desde entonces, la API no cobra.
  pagar(id: string, huella: string, comprador: DatosComprador | null): Promise<CompraDetalle> {
    return firstValueFrom(this.http.post<CompraDetalle>(`/api/reservas/${id}/pago`, { huella, ...comprador }));
  }

  async soltar(id: string): Promise<void> {
    await firstValueFrom(this.http.delete(`/api/reservas/${id}`));
  }
}
