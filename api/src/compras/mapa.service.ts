import { Injectable, MessageEvent, OnModuleDestroy } from '@nestjs/common';
import type { ButacaOcupada, CambioButaca } from '@picture-house/compartido';
import { DataSource, MoreThan } from 'typeorm';
import { filter, interval, map, merge, Observable, Subject, takeUntil } from 'rxjs';
import { CompraButaca } from './compra-butaca.entity.js';

const CADA_CUANTO_LATE = 25_000;

// El mapa en vivo. Un Subject de RxJS es como un altavoz: lo que se le dice con next() lo escuchan todos los suscriptos.
// Vive en la memoria de este servidor: alcanza porque hay uno solo. Con varios habría que avisarse entre ellos (por ejemplo, con
// LISTEN/NOTIFY de Postgres).
@Injectable()
export class MapaService implements OnModuleDestroy {
  private readonly cambios = new Subject<{ funcionId: string; butacas: CambioButaca[] }>();
  private readonly apagado = new Subject<void>();

  constructor(private readonly dataSource: DataSource) {}

  // Vendidas, o reservadas con la reserva todavía vigente
  async ocupadas(funcionId: string): Promise<ButacaOcupada[]> {
    const ahora = new Date();
    const filas = await this.dataSource.getRepository(CompraButaca).find({
      where: [
        { funcionId, estado: 'vendida' },
        { funcionId, estado: 'reservada', compra: { expiraAt: MoreThan(ahora) } },
      ],
      relations: { compra: true },
    });
    return filas.map(({ butacaCodigo, estado, compra }) =>
      estado === 'vendida'
        ? { codigo: butacaCodigo, estado, segundos: null }
        : { codigo: butacaCodigo, estado: 'reservada', segundos: segundosHasta(compra.expiraAt, ahora) },
    );
  }

  // Se llama DESPUÉS de confirmar la transacción: si se avisara antes y algo la deshiciera, el mapa mostraría algo falso
  avisar(funcionId: string, butacas: CambioButaca[]): void {
    if (butacas.length > 0) this.cambios.next({ funcionId, butacas });
  }

  // Lo que escucha cada navegador que mira esa función
  eventos(funcionId: string): Observable<MessageEvent> {
    const deEstaFuncion = this.cambios.pipe(
      filter((c) => c.funcionId === funcionId),
      map((c): MessageEvent => ({ type: 'butacas', data: c.butacas })),
    );
    // Los intermediarios (Render, Vercel) cortan una conexión que pasa mucho tiempo callada: cada tanto se manda un "latido"
    const latidos = interval(CADA_CUANTO_LATE).pipe(map((): MessageEvent => ({ type: 'latido', data: '' })));
    return merge(deEstaFuncion, latidos).pipe(takeUntil(this.apagado));
  }

  // Al apagar el servidor hay que soltar estas conexiones: son de las que no terminan solas, y lo dejarían esperando
  onModuleDestroy(): void {
    this.apagado.next();
  }
}

export function segundosHasta(momento: Date, ahora = new Date()): number {
  return Math.max(0, Math.ceil((momento.getTime() - ahora.getTime()) / 1000));
}
