import { Component, inject, signal, computed, OnInit } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { form, FormField } from '@angular/forms/signals';
import { FuncionService } from '../../../../services/funcion-service';
import { FuncionConRelaciones, ResumenCancelacion } from '../../../../modelos/funcion-model';
import { textoResumenCancelacion } from '../../../../utilidades/resumen-cancelacion';
import { enRangoHorario, formatearDia, formatearHora, hoyAr, partesAr } from '../../../../utilidades/fechas-ar';
import { PesosPipe } from '../../../../pipes/comunes/pesos.pipe';
import { FechaCortaArPipe, HoraArPipe } from '../../../../pipes/comunes/fechas-ar.pipes';
import { FormatoSalaPipe } from '../../../../pipes/sala/sala.pipes';
import { IdiomaFuncionPipe } from '../../../../pipes/funcion/idioma-funcion.pipe';

interface DiaConFunciones {
  fecha: string; // 'YYYY-MM-DD', sirve como clave del día
  etiqueta: string; // 'lunes, 5 de octubre'
  funciones: FuncionConRelaciones[];
}

interface Filtros {
  desde: string; // 'YYYY-MM-DD'; vacío = sin límite
  hasta: string;
  horaDesde: string; // 'HH:mm'; vacío = cualquier horario
  horaHasta: string;
}

const SIN_FILTROS: Filtros = { desde: '', hasta: '', horaDesde: '', horaHasta: '' };

// Días y horarios de UNA película (/admin/funciones/pelicula/:id): ver butacas, modificar y cancelar cada función.
// Se ve un día a la vez; los filtros (rango de fechas y rango horario) deciden qué días y qué funciones aparecen.
@Component({
  imports: [FormField, RouterLink, PesosPipe, FechaCortaArPipe, HoraArPipe, FormatoSalaPipe, IdiomaFuncionPipe],
  selector: 'app-funciones-pelicula',
  styleUrl: './funciones-pelicula.css',
  templateUrl: './funciones-pelicula.html',
})
export class FuncionesPelicula implements OnInit {
  private funcionService = inject(FuncionService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);

  readonly peliculaId = this.route.snapshot.paramMap.get('id') ?? '';
  funciones = signal<FuncionConRelaciones[]>([]);
  cargando = signal(false);
  errorMsg = signal('');
  // Resultado de la última cancelación (para mostrar a quién hay que contactar por fuera)
  ultimaCancelacion = signal<ResumenCancelacion | null>(null);

  // Al cargar toma los valores por defecto (ver filtrosPorDefecto)
  private filtrosModel = signal<Filtros>(SIN_FILTROS);
  filtrosForm = form(this.filtrosModel);

  pelicula = computed(() => this.funciones()[0]?.peliculas ?? null);

  // Por defecto: desde hoy hasta el último día con funciones, en cualquier horario
  private filtrosPorDefecto = computed<Filtros>(() => {
    const hoy = hoyAr();
    const ultima = this.funciones().at(-1);
    const ultimoDia = ultima ? partesAr(ultima.inicio).fecha : hoy;
    return { ...SIN_FILTROS, desde: hoy, hasta: ultimoDia > hoy ? ultimoDia : hoy };
  });

  filtrosCambiados = computed(() => {
    const actual = this.filtrosModel();
    const inicial = this.filtrosPorDefecto();
    return (Object.keys(inicial) as (keyof Filtros)[]).some((campo) => actual[campo] !== inicial[campo]);
  });

  fechasInvertidas = computed(() => {
    const { desde, hasta } = this.filtrosModel();
    return !!desde && !!hasta && desde > hasta;
  });

  // Si se están mirando días anteriores a hoy, el listado también se abre con las pasadas
  incluyePasadas = computed(() => this.filtrosModel().desde < hoyAr());

  // Funciones que pasan los filtros, agrupadas por día (ya vienen ordenadas por inicio)
  dias = computed<DiaConFunciones[]>(() => {
    const { desde, hasta, horaDesde, horaHasta } = this.filtrosModel();
    const dias: DiaConFunciones[] = [];

    for (const fn of this.funciones()) {
      const { fecha, hora } = partesAr(fn.inicio);
      if ((desde && fecha < desde) || (hasta && fecha > hasta)) continue;
      if (!enRangoHorario(hora, horaDesde, horaHasta)) continue;

      let dia = dias.find((d) => d.fecha === fecha);
      if (!dia) {
        dia = { fecha, etiqueta: formatearDia(fn.inicio), funciones: [] };
        dias.push(dia);
      }
      dia.funciones.push(fn);
    }
    return dias;
  });

  // El día elegido; si los filtros lo dejan afuera, se muestra el primero que quede
  private diaElegido = signal<string | null>(this.route.snapshot.queryParamMap.get('dia'));
  diaActual = computed(() => this.dias().find((d) => d.fecha === this.diaElegido()) ?? this.dias()[0] ?? null);

  async ngOnInit() {
    this.cargando.set(true);
    try {
      this.funciones.set(await this.funcionService.getDePelicula(this.peliculaId));

      // ?pasadas=1 (viene del listado o de las butacas de una función que ya pasó): desde la primera función
      const primera = this.funciones()[0];
      const conPasadas = this.route.snapshot.queryParamMap.has('pasadas') && primera;
      const inicial = this.filtrosPorDefecto();
      const primerDia = conPasadas ? partesAr(primera.inicio).fecha : inicial.desde;
      this.filtrosModel.set({ ...inicial, desde: primerDia < inicial.desde ? primerDia : inicial.desde });
    } catch (e: any) {
      this.errorMsg.set(e?.message ?? 'No se pudieron cargar las funciones');
    } finally {
      this.cargando.set(false);
    }
  }

  // El día queda en la URL: al volver de otra pantalla con "atrás" se ve el mismo
  elegirDia(fecha: string) {
    this.diaElegido.set(fecha);
    this.router.navigate([], { queryParams: { dia: fecha }, queryParamsHandling: 'merge', replaceUrl: true });
  }

  restablecerFiltros() {
    this.filtrosModel.set(this.filtrosPorDefecto());
  }

  yaPaso(f: FuncionConRelaciones): boolean {
    return new Date(f.inicio).getTime() < Date.now();
  }

  // La película termina a los "duracion" minutos del inicio (sin contar los 30 min de limpieza)
  finPelicula(f: FuncionConRelaciones): string {
    return new Date(new Date(f.inicio).getTime() + f.peliculas.duracion_minutos * 60_000).toISOString();
  }

  onClickModificar(f: FuncionConRelaciones) {
    this.router.navigate(['/admin/funciones/crear'], { queryParams: { id: f.id } });
  }

  // Antes de cancelar se muestra cuántas compras afecta y cómo se compensa; recién ahí se confirma.
  // La base hace todo junto: cancela la función y compensa a los compradores (crédito + notificación).
  async cancelar(f: FuncionConRelaciones) {
    this.errorMsg.set('');
    this.ultimaCancelacion.set(null);

    try {
      const resumen = await this.funcionService.resumenCancelacion([f.id]);
      const funcion = `"${f.peliculas.nombre}" del ${formatearDia(f.inicio)} a las ${formatearHora(f.inicio)}`;
      if (!confirm(`¿Cancelar la función de ${funcion}?

${textoResumenCancelacion(resumen)}`)) return;

      const hecho = await this.funcionService.cancelar(f.id);
      this.funciones.update((lista) => lista.map((x) => (x.id === f.id ? { ...x, activa: false } : x)));
      this.ultimaCancelacion.set(hecho);
    } catch (e: any) {
      this.errorMsg.set(e?.message ?? 'No se pudo cancelar la función');
    }
  }
}
