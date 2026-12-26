import { HttpClient } from '@angular/common/http';
import { inject, Service, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { Auth } from './auth';

// Alertas de estreno: la cuenta pide que le avisen cuando abra la venta de una película próxima.
// El aviso llega a "Mi perfil > Notificaciones" (el sistema no envía mails).
@Service()
export class AlertaService {
  private http = inject(HttpClient);
  private auth = inject(Auth);
  private readonly url = '/api/usuarios/yo/alertas';

  // Ids de las películas con una alerta pendiente de la cuenta (para marcar los botones "Avisarme")
  activas = signal<Set<string>>(new Set());

  async cargar(): Promise<void> {
    const ids = this.auth.perfil() ? await firstValueFrom(this.http.get<string[]>(this.url)) : [];
    this.activas.set(new Set(ids));
  }

  // Activa el aviso o lo quita, según como esté
  async alternar(peliculaId: string): Promise<void> {
    const estaActiva = this.activas().has(peliculaId);
    const url = `${this.url}/${peliculaId}`;
    await firstValueFrom(estaActiva ? this.http.delete(url) : this.http.put(url, null));

    this.activas.update((set) => {
      const nuevo = new Set(set);
      if (estaActiva) nuevo.delete(peliculaId);
      else nuevo.add(peliculaId);
      return nuevo;
    });
  }

  // Genera los avisos de las alertas cuya venta ya abrió. Se llama al entrar a la app.
  async revisar(): Promise<void> {
    if (this.auth.perfil()) await firstValueFrom(this.http.post(`${this.url}/revisar`, null));
  }
}
