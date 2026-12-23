import { HttpClient } from '@angular/common/http';
import { Service, inject } from '@angular/core';
import type { CuentaPersonal, Rol } from '@picture-house/compartido';
import { firstValueFrom } from 'rxjs';

// Personal del cine y sus roles (API: módulo usuarios). Todas estas rutas son solo para el admin.
@Service()
export class EmpleadoService {
  private http = inject(HttpClient);

  // Personal actual: todas las cuentas con un rol distinto de cliente
  getPersonal(): Promise<CuentaPersonal[]> {
    return firstValueFrom(this.http.get<CuentaPersonal[]>('/api/usuarios/personal'));
  }

  // Busca una cuenta por su email exacto, sin importar mayúsculas. Si no existe, falla con el mensaje para mostrar.
  buscarPorEmail(email: string): Promise<CuentaPersonal> {
    return firstValueFrom(this.http.get<CuentaPersonal>('/api/usuarios/buscar', { params: { email } }));
  }

  cambiarRol(id: string, rol: Rol): Promise<CuentaPersonal> {
    return firstValueFrom(this.http.patch<CuentaPersonal>(`/api/usuarios/${id}/rol`, { rol }));
  }
}
