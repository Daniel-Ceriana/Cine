import { HttpClient } from '@angular/common/http';
import { computed, inject, Service, signal } from '@angular/core';
import type { EstadoDemo } from '@picture-house/compartido';
import { firstValueFrom } from 'rxjs';

// La demo pública: cuándo vuelve a su versión original y si volvió mientras alguien la usaba.
// La API manda una huella en cada respuesta (encabezado X-Demo) que cambia cuando cambia el estado. Así la web se entera con el
// pedido siguiente, sin preguntar cada tanto: eso no dejaría dormir al servidor.
@Service()
export class DemoService {
  private http = inject(HttpClient);

  private huella: string | null = null;
  private _estado = signal<EstadoDemo | null>(null);

  readonly estado = this._estado.asReadonly();
  readonly activa = computed(() => this._estado()?.activa ?? false);
  readonly seReinicio = signal(false);

  // La llama el interceptor con cada respuesta
  mirarHuella(huella: string | null): void {
    if (!huella || huella === this.huella) return;
    const esLaPrimera = this.huella === null;
    this.huella = huella;
    if (!esLaPrimera) void this.cargar();
  }

  async cargar(): Promise<void> {
    try {
      this.aplicar(await firstValueFrom(this.http.get<EstadoDemo>('/api/demo')));
    } catch {
      // sin este dato la app funciona igual: solo no se ve el cartel
    }
  }

  // Solo el propietario
  async reiniciar(): Promise<void> {
    this.aplicar(await firstValueFrom(this.http.post<EstadoDemo>('/api/admin/demo/reiniciar', {})));
  }

  private aplicar(nuevo: EstadoDemo): void {
    const anterior = this._estado()?.reiniciada_at;
    if (anterior && anterior !== nuevo.reiniciada_at) this.seReinicio.set(true);
    this._estado.set(nuevo);
  }
}
