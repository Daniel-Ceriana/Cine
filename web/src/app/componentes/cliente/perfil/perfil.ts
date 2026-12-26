import { Component, inject, signal, computed, OnInit } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Auth } from '../../../services/auth';
import { PuntosService } from '../../../services/puntos-service';
import { NotificacionService } from '../../../services/notificacion-service';
import { CompraService } from '../../../services/compra-service';
import { CreditoService } from '../../../services/credito-service';
import { ConfiguracionService } from '../../../services/configuracion-service';
import { ReseniaService } from '../../../services/resenia-service';
import { AlertaService } from '../../../services/alerta-service';
import { TarjetaCompra } from '../../compartido/tarjeta-compra/tarjeta-compra';
import { Estrellas } from '../../compartido/estrellas/estrellas';
import { MiPelicula } from '../../../modelos/resenia-model';
import { CompraDetalle } from '../../../modelos/compra-model';
import { MovimientoCredito } from '../../../modelos/credito-model';
import { MovimientoPuntos } from '../../../modelos/puntos-model';
import { NotificacionModel } from '../../../modelos/notificacion-model';
import { PesosPipe } from '../../../pipes/comunes/pesos.pipe';
import { DiaArPipe, HoraArPipe } from '../../../pipes/comunes/fechas-ar.pipes';
import { PuntosPipe, TipoMovimientoPipe } from '../../../pipes/puntos/puntos.pipes';

type Pestana = 'compras' | 'peliculas' | 'resumen' | 'notificaciones';
type FiltroMovimientos = 'todos' | 'canjes';
type FiltroPeliculas = 'todas' | 'con' | 'sin';

// "Mi perfil": mis compras (con cancelación), las películas que vi y mis reseñas, puntos, crédito, datos y notificaciones.
// (El sistema no envía mails: todos los avisos se ven acá.)
@Component({
  imports: [TarjetaCompra, Estrellas, RouterLink, PesosPipe, DiaArPipe, HoraArPipe, PuntosPipe, TipoMovimientoPipe],
  selector: 'app-perfil',
  styleUrl: './perfil.css',
  templateUrl: './perfil.html',
})
export class Perfil implements OnInit {
  private auth = inject(Auth);
  private puntosService = inject(PuntosService);
  private notificacionService = inject(NotificacionService);
  private compraService = inject(CompraService);
  private creditoService = inject(CreditoService);
  private configuracionService = inject(ConfiguracionService);
  private reseniaService = inject(ReseniaService);
  private alertaService = inject(AlertaService);

  perfil = this.auth.perfil;
  email = computed(() => this.perfil()?.email ?? '');

  pestana = signal<Pestana>('compras');
  filtro = signal<FiltroMovimientos>('todos');
  filtroPeliculas = signal<FiltroPeliculas>('todas');

  movimientos = signal<MovimientoPuntos[]>([]);
  notificaciones = signal<NotificacionModel[]>([]);
  compras = signal<CompraDetalle[]>([]);
  misPeliculas = signal<MiPelicula[]>([]);
  movimientosCredito = signal<MovimientoCredito[]>([]);
  horasCancelacion = signal(2);
  cancelandoId = signal<string | null>(null);
  okMsg = signal('');
  cargando = signal(false);
  errorMsg = signal('');

  movimientosVisibles = computed(() =>
    this.filtro() === 'canjes' ? this.movimientos().filter((m) => m.tipo === 'canje') : this.movimientos(),
  );
  peliculasVisibles = computed(() => {
    const filtro = this.filtroPeliculas();
    return this.misPeliculas().filter((p) => (filtro === 'con' ? p.estrellas !== null : filtro === 'sin' ? p.estrellas === null : true));
  });
  sinReseniar = computed(() => this.misPeliculas().filter((p) => p.estrellas === null).length);
  noLeidas = computed(() => this.notificaciones().filter((n) => !n.leida).length);

  async ngOnInit() {
    if (!this.perfil()) return;

    this.cargando.set(true);
    try {
      // primero se generan los avisos de estrenos cuya venta ya abrió, así aparecen en las notificaciones
      await this.alertaService.revisar().catch(() => {});

      // el saldo se relee por si cambió desde que se abrió la aplicación (ej.: después de una compra)
      const [compras, horas, movimientos, movimientosCredito, notificaciones, misPeliculas] = await Promise.all([
        this.compraService.getMias(),
        this.configuracionService.getValor('horas_cancelacion').catch(() => 2),
        this.puntosService.getMovimientos(),
        this.creditoService.getMovimientos(),
        this.notificacionService.getMias(),
        this.reseniaService.getMisPeliculas(),
        this.auth.refrescarPerfil(),
      ]);
      this.compras.set(compras);
      this.horasCancelacion.set(horas);
      this.movimientos.set(movimientos);
      this.movimientosCredito.set(movimientosCredito);
      this.notificaciones.set(notificaciones);
      this.misPeliculas.set(misPeliculas);
    } catch (e: any) {
      this.errorMsg.set(e?.message ?? 'No se pudo cargar tu perfil');
    } finally {
      this.cargando.set(false);
    }
  }

  async eliminarResenia(pelicula: MiPelicula) {
    if (!confirm(`¿Eliminar tu reseña de ${pelicula.nombre}?`)) return;

    this.errorMsg.set('');
    this.okMsg.set('');
    try {
      await this.reseniaService.eliminar(pelicula.pelicula_id);
      this.misPeliculas.set(await this.reseniaService.getMisPeliculas());
      this.okMsg.set('Se eliminó tu reseña.');
    } catch (e: any) {
      this.errorMsg.set(e?.message ?? 'No se pudo eliminar la reseña');
    }
  }

  async marcarLeida(n: NotificacionModel) {
    if (n.leida) return;
    try {
      await this.notificacionService.marcarLeida(n.id);
      this.notificaciones.update((lista) => lista.map((x) => (x.id === n.id ? { ...x, leida: true } : x)));
    } catch (e: any) {
      this.errorMsg.set(e?.message ?? 'No se pudo marcar como leída');
    }
  }

  async marcarTodasLeidas() {
    if (this.noLeidas() === 0) return;
    try {
      await this.notificacionService.marcarTodasLeidas();
      this.notificaciones.update((lista) => lista.map((x) => ({ ...x, leida: true })));
    } catch (e: any) {
      this.errorMsg.set(e?.message ?? 'No se pudieron marcar como leídas');
    }
  }

  // Cancela la compra: la API libera las butacas, acredita el crédito y devuelve/quita los puntos.
  // Después se vuelve a leer todo lo que cambió (compras, saldos, historiales y el aviso nuevo).
  async cancelarCompra(compra: CompraDetalle) {
    this.errorMsg.set('');
    this.okMsg.set('');
    this.cancelandoId.set(compra.id);
    try {
      await this.compraService.cancelar(compra.id);
      const [compras, movimientosCredito, movimientos, notificaciones] = await Promise.all([
        this.compraService.getMias(),
        this.creditoService.getMovimientos(),
        this.puntosService.getMovimientos(),
        this.notificacionService.getMias(),
        this.auth.refrescarPerfil(),
      ]);
      this.compras.set(compras);
      this.movimientosCredito.set(movimientosCredito);
      this.movimientos.set(movimientos);
      this.notificaciones.set(notificaciones);
      this.okMsg.set('Compra cancelada. El crédito ya está en tu cuenta.');
    } catch (e: any) {
      this.errorMsg.set(e?.message ?? 'No se pudo cancelar la compra');
    } finally {
      this.cancelandoId.set(null);
    }
  }
}
