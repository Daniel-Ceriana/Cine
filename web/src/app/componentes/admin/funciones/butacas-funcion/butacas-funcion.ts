import { Component, computed, effect, inject, OnInit, signal, untracked } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { FuncionService } from '../../../../services/funcion-service';
import { ButacaService } from '../../../../services/butaca-service';
import { MapaEnVivo } from '../../../../services/mapa-en-vivo';
import { FuncionConRelaciones } from '../../../../modelos/funcion-model';
import { OcupacionButaca } from '../../../../modelos/compra-model';
import { BUTACAS, TOTAL_BUTACAS } from '../../../../modelos/sala-plantilla';
import { MapaButacas } from '../../../compartido/mapa-butacas/mapa-butacas';
import { partesAr } from '../../../../utilidades/fechas-ar';
import { PesosPipe } from '../../../../pipes/comunes/pesos.pipe';
import { DiaArPipe, HoraArPipe } from '../../../../pipes/comunes/fechas-ar.pipes';
import { FormatoSalaPipe } from '../../../../pipes/sala/sala.pipes';
import { TipoButacaPipe } from '../../../../pipes/butaca/butaca.pipes';

// La ocupación en vivo. El mapa en vivo dice qué butacas cambiaron pero no quién las compró (lo escucha cualquiera): cada vez que
// avisa algo, se vuelven a pedir los datos completos por la ruta del admin.
@Component({
  imports: [RouterLink, MapaButacas, PesosPipe, DiaArPipe, HoraArPipe, FormatoSalaPipe, TipoButacaPipe],
  providers: [MapaEnVivo],
  selector: 'app-butacas-funcion',
  styleUrl: './butacas-funcion.css',
  templateUrl: './butacas-funcion.html',
})
export class ButacasFuncion implements OnInit {
  private route = inject(ActivatedRoute);
  private funcionService = inject(FuncionService);
  private butacaService = inject(ButacaService);
  private mapa = inject(MapaEnVivo);

  private funcionId = '';

  funcion = signal<FuncionConRelaciones | null>(null);
  ocupacion = signal<OcupacionButaca[]>([]);
  tomadas = computed(() => this.ocupacion().map((o) => ({ codigo: o.butaca_codigo, estado: o.estado })));
  codigoElegido = signal<string | null>(null);
  cargando = signal(false);
  errorMsg = signal('');

  vendidas = computed(() => this.ocupacion().filter((o) => o.estado === 'vendida'));
  enProceso = computed(() => this.ocupacion().filter((o) => o.estado === 'reservada').length);
  libres = computed(() => TOTAL_BUTACAS - this.ocupacion().length);
  // Lo que se cobró por las entradas de esta función (sin el candy): el total de cada compra pagada, contada
  // una sola vez (una compra tiene varias butacas, y su total ya incluye el cupón y los puntos canjeados).
  // Al total se le resta la parte del candy ya con su descuento.
  recaudacion = computed(() => {
    const totales = new Map(
      this.vendidas().map((o) => {
        const candy = Number(o.compras.candy_subtotal) - Number(o.compras.candy_descuento);
        return [o.compra_id, Number(o.compras.total) - candy];
      }),
    );
    return [...totales.values()].reduce((suma, total) => suma + total, 0);
  });

  // Si la función no se pudo cargar no se sabe su película: se vuelve al listado
  rutaVolver = computed(() => {
    const f = this.funcion();
    return f ? ['/admin/funciones/pelicula', f.pelicula_id] : ['/admin/funciones'];
  });
  diaFuncion = computed(() => {
    const f = this.funcion();
    return f ? partesAr(f.inicio).fecha : null;
  });
  yaPaso = computed(() => new Date(this.funcion()?.inicio ?? Date.now()).getTime() < Date.now());

  // Datos de la butaca que se tocó en el mapa
  detalle = computed(() => {
    const codigo = this.codigoElegido();
    if (!codigo) return null;
    return {
      codigo,
      tipo: BUTACAS.find((b) => b.codigo === codigo)?.tipo ?? 'normal',
      ocupacion: this.ocupacion().find((o) => o.butaca_codigo === codigo) ?? null,
    };
  });

  async ngOnInit() {
    this.funcionId = this.route.snapshot.paramMap.get('id') ?? '';
    this.cargando.set(true);
    try {
      this.funcion.set(await this.funcionService.getParaAdmin(this.funcionId));
      await this.mapa.abrir(this.funcionId);
    } catch (e: any) {
      this.errorMsg.set(e?.message ?? 'No se pudo cargar la función');
    } finally {
      this.cargando.set(false);
    }
  }

  constructor() {
    effect(() => {
      this.mapa.ocupadas(); // cambia con cada aviso y cuando vence una reserva
      if (this.funcion()) untracked(() => this.cargarOcupacion());
    });
  }

  private async cargarOcupacion() {
    try {
      this.ocupacion.set(await this.butacaService.getOcupacion(this.funcionId));
    } catch (e: any) {
      this.errorMsg.set(e?.message ?? 'No se pudieron cargar las butacas');
    }
  }

  onButacaClick(codigo: string) {
    this.codigoElegido.set(this.codigoElegido() === codigo ? null : codigo);
  }
}
