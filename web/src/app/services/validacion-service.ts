import { HttpClient } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import type { CodigoEjemplo } from '@picture-house/compartido';
import { ResultadoCodigo, SeccionValidacion } from '../modelos/validacion-model';

// Validación de entradas y candy por código. Las reglas (horario, un solo uso por sector) y los permisos los controla la API.
@Service()
export class ValidacionService {
  private http = inject(HttpClient);

  // Muestra qué compra es y si se puede validar ahora, sin modificar nada
  consultar(codigo: string, seccion: SeccionValidacion): Promise<ResultadoCodigo> {
    return firstValueFrom(this.http.get<ResultadoCodigo>(this.ruta(codigo, seccion)));
  }

  // Marca el código como usado en ese sector. Si ya se usó, da error con quién y cuándo.
  validar(codigo: string, seccion: SeccionValidacion): Promise<ResultadoCodigo> {
    return firstValueFrom(this.http.post<ResultadoCodigo>(this.ruta(codigo, seccion), null));
  }

  // Un código para probar la pantalla. Solo existe en la demo; null = no hay ninguno
  async ejemplo(seccion: SeccionValidacion): Promise<string | null> {
    return (await firstValueFrom(this.http.post<CodigoEjemplo>(`/api/validacion/${seccion}/ejemplo`, null))).codigo;
  }

  // Lo que se escribió puede traer espacios o barras: encodeURIComponent evita que cambien la dirección
  private ruta(codigo: string, seccion: SeccionValidacion): string {
    return `/api/validacion/${seccion}/${encodeURIComponent(codigo.trim())}`;
  }
}
