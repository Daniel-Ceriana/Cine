import { computed, DestroyRef, inject, Service, signal } from '@angular/core';
import { ButacaTomada, CambioButaca } from '../modelos/compra-model';
import { ButacaService } from './butaca-service';

interface Tomada {
  estado: ButacaTomada['estado'];
  hasta: number | null; // cuándo vence, con el reloj de este dispositivo (null = vendida)
}

// Las butacas tomadas de una función, al día. Lo usan la compra y la pantalla de ocupación del admin.
// autoProvided: false = no hay una sola instancia para toda la aplicación: cada pantalla lo pone en sus `providers`, recibe la
// suya, y al salir de la pantalla se destruye (y deja de escuchar).
@Service({ autoProvided: false })
export class MapaEnVivo {
  private butacaService = inject(ButacaService);

  private tomadas = signal<ReadonlyMap<string, Tomada>>(new Map());
  readonly ocupadas = computed<ButacaTomada[]>(() => [...this.tomadas()].map(([codigo, { estado }]) => ({ codigo, estado })));

  private funcionId = '';
  private dejarDeEscuchar?: () => void;
  // Lo que se avisa mientras viaja la lista completa: puede ser más nuevo que ella, así que se aplica después
  private mientrasTanto: CambioButaca[] = [];

  constructor() {
    // Una reserva que vence se libera sola: el servidor ya dijo cuánto le quedaba y no vuelve a avisar
    const reloj = setInterval(() => this.sacarVencidas(), 1000);
    inject(DestroyRef).onDestroy(() => {
      clearInterval(reloj);
      this.dejarDeEscuchar?.();
    });
  }

  // Falla si no se pudo traer la lista la primera vez; después, los cortes se arreglan solos
  async abrir(funcionId: string): Promise<void> {
    this.dejarDeEscuchar?.(); // por si es un reintento
    this.funcionId = funcionId;
    this.dejarDeEscuchar = this.butacaService.escuchar(
      funcionId,
      (cambios) => {
        this.mientrasTanto.push(...cambios);
        this.aplicar(cambios);
      },
      // Al conectar (y al reconectar) se pide la lista entera: lo que pasó durante el corte no se avisó
      () => this.recargar().catch(() => {}),
    );
    await this.recargar();
  }

  async recargar(): Promise<void> {
    this.mientrasTanto = [];
    const lista = await this.butacaService.getOcupadas(this.funcionId);
    this.tomadas.set(new Map());
    this.aplicar([...lista, ...this.mientrasTanto]);
  }

  private aplicar(cambios: CambioButaca[]): void {
    this.tomadas.update((antes) => {
      const mapa = new Map(antes);
      for (const { codigo, estado, segundos } of cambios) {
        if (estado === 'libre') mapa.delete(codigo);
        else mapa.set(codigo, { estado, hasta: segundos === null ? null : Date.now() + segundos * 1000 });
      }
      return mapa;
    });
  }

  private sacarVencidas(): void {
    const ahora = Date.now();
    const vencio = ({ hasta }: Tomada) => hasta !== null && hasta <= ahora;
    // Solo se toca la señal si hay algo que sacar: cambiarla vuelve a dibujar el mapa
    if ([...this.tomadas().values()].some(vencio)) {
      this.tomadas.update((antes) => new Map([...antes].filter(([, t]) => !vencio(t))));
    }
  }
}
