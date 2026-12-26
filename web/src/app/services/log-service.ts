import { HttpClient } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { FiltrosLog, LogModel, UsuarioLog } from '../modelos/log-model';

// El log lo escribe la API con cada cambio del personal: acá solo se lee.
@Service()
export class LogService {
  private http = inject(HttpClient);

  // Una página, de lo más nuevo a lo más viejo. `saltear` es cuántos renglones ya se mostraron.
  getPagina(filtros: FiltrosLog, saltear: number, cantidad: number): Promise<LogModel[]> {
    const params: Record<string, string | number> = { desde: filtros.desde, hasta: filtros.hasta, saltear, cantidad };
    // '' = todos: ese filtro no se manda
    if (filtros.usuarioId) params['usuario_id'] = filtros.usuarioId;
    if (filtros.accion) params['accion'] = filtros.accion;
    if (filtros.entidad) params['entidad'] = filtros.entidad;
    return firstValueFrom(this.http.get<LogModel[]>('/api/admin/log', { params }));
  }

  // Las cuentas que tienen actividad, por nombre
  getUsuarios(): Promise<UsuarioLog[]> {
    return firstValueFrom(this.http.get<UsuarioLog[]>('/api/admin/log/usuarios'));
  }
}
