import { HttpClient } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { FilaOcupacion } from '../modelos/ocupacion-model';
import { Rankings } from '../modelos/ranking-model';
import { FilaReporte } from '../modelos/reporte-model';

// Consultas del admin sobre las ventas, entre dos fechas 'YYYY-MM-DD': el reporte de facturación y los datos de los gráficos
@Service()
export class ReporteService {
  private http = inject(HttpClient);
  private readonly url = '/api/admin/reportes';

  // Un renglón por día con ventas o cancelaciones
  getFacturacion(desde: string, hasta: string): Promise<FilaReporte[]> {
    return firstValueFrom(this.http.get<FilaReporte[]>(`${this.url}/facturacion`, { params: { desde, hasta } }));
  }

  // Los más vendidos. El período se mide por el día de la función.
  getRankings(desde: string, hasta: string): Promise<Rankings> {
    return firstValueFrom(this.http.get<Rankings>(`${this.url}/rankings`, { params: { desde, hasta } }));
  }

  // Cuánto se llenaron las funciones que ya empezaron, por día de la semana y hora
  getOcupacion(desde: string, hasta: string): Promise<FilaOcupacion[]> {
    return firstValueFrom(this.http.get<FilaOcupacion[]>(`${this.url}/ocupacion`, { params: { desde, hasta } }));
  }
}
