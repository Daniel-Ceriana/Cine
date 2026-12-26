import { Component, inject, signal, OnInit } from '@angular/core';
import type { Promocion2x1 } from '@picture-house/compartido';
import { PromocionService } from '../../../services/promocion-service';

const DIAS = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];

// Qué días de la semana hay 2x1. Los 7 días están siempre: se prenden y se apagan, no se crean ni se borran.
@Component({
  selector: 'app-promociones',
  styleUrls: ['../estilosAdmin/lista-admin.css', './promociones.css'],
  templateUrl: './promociones.html',
})
export class Promociones implements OnInit {
  private promocionService = inject(PromocionService);

  dias = signal<Promocion2x1[]>([]);
  cargando = signal(true);
  guardando = signal(false);
  errorMsg = signal('');

  async ngOnInit() {
    try {
      const dias = await this.promocionService.getDias();
      // La API cuenta desde el domingo (0); acá la semana empieza el lunes, como en el resto de la app
      this.dias.set([...dias.filter((d) => d.dia_semana !== 0), ...dias.filter((d) => d.dia_semana === 0)]);
    } catch (e: any) {
      this.errorMsg.set(e?.message ?? 'No se pudieron cargar los días de 2x1');
    } finally {
      this.cargando.set(false);
    }
  }

  nombre(dia: Promocion2x1): string {
    return DIAS[dia.dia_semana];
  }

  async alternar(dia: Promocion2x1) {
    this.errorMsg.set('');
    this.guardando.set(true);
    try {
      const guardado = await this.promocionService.cambiar(dia.dia_semana, !dia.activa);
      this.dias.update((lista) => lista.map((d) => (d.dia_semana === guardado.dia_semana ? guardado : d)));
    } catch (e: any) {
      this.errorMsg.set(e?.message ?? 'No se pudo guardar el cambio');
    } finally {
      this.guardando.set(false);
    }
  }
}
