import { HttpClient } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { ConfiguracionModel } from '../modelos/credito-model';

@Service()
export class ConfiguracionService {
  private http = inject(HttpClient);

  getTodas(): Promise<ConfiguracionModel[]> {
    return firstValueFrom(this.http.get<ConfiguracionModel[]>('/api/configuracion'));
  }

  async getValor(clave: string): Promise<number> {
    const encontrado = (await this.getTodas()).find((c) => c.clave === clave);
    if (!encontrado) throw new Error(`No existe la configuración "${clave}"`);
    return encontrado.valor;
  }

  // Todos juntos en un pedido: se guardan todos o ninguno
  async guardar(valores: { clave: string; valor: number }[]): Promise<void> {
    await firstValueFrom(this.http.put('/api/admin/configuracion', { valores }));
  }
}
