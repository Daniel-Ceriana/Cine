import { HttpClient } from '@angular/common/http';
import { inject, isDevMode, Service } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { ButacaOcupada, CambioButaca, OcupacionButaca } from '../modelos/compra-model';

const REINTENTO_MS = 5000;

// Publicada, la web le habla a la API por su propio dominio: Vercel reenvía /api (vercel.json). La conexión en vivo es la excepción: va
// directo a Render, porque Vercel corta a los 2 minutos. Si cambia esta dirección, cambia también en vercel.json (dos veces).
const API_DIRECTA = isDevMode() ? '' : 'https://cine-qm2s.onrender.com';

@Service()
export class ButacaService {
  private http = inject(HttpClient);

  // Las tomadas de una función, SIN datos de quien las compró: es lo que ve el cliente
  getOcupadas(funcionId: string): Promise<ButacaOcupada[]> {
    return firstValueFrom(this.http.get<ButacaOcupada[]>(`/api/funciones/${funcionId}/butacas`));
  }

  // Las tomadas, con los datos de quien las compró (solo admin)
  getOcupacion(funcionId: string): Promise<OcupacionButaca[]> {
    return firstValueFrom(this.http.get<OcupacionButaca[]>(`/api/admin/funciones/${funcionId}/ocupacion`));
  }

  // Los cambios del mapa en vivo (SSE). EventSource viene con el navegador: deja un pedido abierto por el que el servidor va
  // mandando avisos, y si se corta vuelve a conectarse solo. Devuelve la función para dejar de escuchar.
  escuchar(funcionId: string, alCambiar: (butacas: CambioButaca[]) => void, alConectar: () => void): () => void {
    let fuente: EventSource;
    let reintento: ReturnType<typeof setTimeout> | undefined;

    const conectar = () => {
      // ngsw-bypass: que el service worker no se meta en este pedido, porque no termina nunca
      fuente = new EventSource(`${API_DIRECTA}/api/funciones/${funcionId}/butacas/eventos?ngsw-bypass=true`);
      fuente.addEventListener('open', alConectar);
      fuente.addEventListener('butacas', (e) => alCambiar(JSON.parse((e as MessageEvent<string>).data)));
      fuente.addEventListener('error', () => {
        // Se reconecta solo si se cortó. Si el servidor contestó con un error (por ejemplo, está arrancando), se rinde y queda
        // cerrado: ahí hay que insistir a mano.
        if (fuente.readyState === EventSource.CLOSED) reintento = setTimeout(conectar, REINTENTO_MS);
      });
    };

    conectar();
    return () => {
      clearTimeout(reintento);
      fuente.close();
    };
  }
}
