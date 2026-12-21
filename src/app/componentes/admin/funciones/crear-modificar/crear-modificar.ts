import { Component, inject, signal, computed, OnInit } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { form, FormField } from '@angular/forms/signals';
import { textoResumenCancelacion } from '../../../../utilidades/resumen-cancelacion';
import { ConfirmarSalida, confirmarDescartar } from '../../../../guards/salida-guard';
import { FuncionService } from '../../../../services/funcion-service';
import { PeliculaService } from '../../../../services/peliculas-service';
import { IdiomaFuncion, AlcanceModificar, FuncionConRelaciones } from '../../../../modelos/funcion-model';
import { FormatoSala } from '../../../../modelos/sala-model';
import { PeliculaModel } from '../../../../modelos/pelicula-model';
import { hoyAr, partesAr, sumarDias } from '../../../../utilidades/fechas-ar';
import { CalendarioDias } from '../../../compartido/calendario-dias/calendario-dias';
import { PesosPipe } from '../../../../pipes/comunes/pesos.pipe';
import { DuracionPipe } from '../../../../pipes/comunes/duracion.pipe';
import { FechaCortaArPipe } from '../../../../pipes/comunes/fechas-ar.pipes';
import { IdiomaFuncionPipe } from '../../../../pipes/funcion/idioma-funcion.pipe';

interface FuncionFormModel {
  pelicula_id: string;
  formato: FormatoSala;
  idioma: IdiomaFuncion;
  precio_base: number | null; // null = todavía sin cargar
  con_preventa: boolean;
}

// Crear funciones (todos los días elegidos × todos los horarios) o modificar una, o esa y las siguientes de su serie.
// A la izquierda se elige; a la derecha, el resumen muestra en todo momento qué se va a guardar.
@Component({
  imports: [FormField, RouterLink, CalendarioDias, PesosPipe, DuracionPipe, FechaCortaArPipe, IdiomaFuncionPipe],
  selector: 'app-crear-modificar-funcion',
  styleUrls: ['../../estilosAdmin/form-admin.css', './crear-modificar.css'],
  templateUrl: './crear-modificar.html',
})
export class CrearModificarFuncion implements OnInit, ConfirmarSalida {
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private funcionService = inject(FuncionService);
  private peliculasService = inject(PeliculaService);

  readonly formatos: FormatoSala[] = ['2D', '3D', '4D', '5D'];
  readonly idiomas: IdiomaFuncion[] = ['castellano', 'subtitulada'];

  errorMsg = signal('');
  cargando = signal(false);
  guardando = signal(false);
  intentoEnvio = signal(false);

  peliculas = signal<PeliculaModel[]>([]);

  // Al modificar: la función elegida y si pertenece a una serie (creadas juntas, con el mismo horario)
  funcionBase = signal<FuncionConRelaciones | null>(null);
  esEdicion = computed(() => this.funcionBase() !== null);
  tieneSerie = computed(() => !!this.funcionBase()?.serie_id);
  alcance = signal<AlcanceModificar>('una');

  private model = signal<FuncionFormModel>({
    pelicula_id: '',
    formato: '2D',
    idioma: 'castellano',
    precio_base: null,
    con_preventa: false,
  });
  funcionForm = form(this.model);

  // ---- Días ----
  // Al modificar hay dos selecciones (el día de esta función y los de su serie): así cambiar el alcance y volver
  // no pierde lo elegido
  private diaUnico = signal<string[]>([]);
  private diasVarios = signal<string[]>([]);
  modoVarios = computed(() => !this.esEdicion() || this.alcance() === 'siguientes');
  fechas = computed(() => (this.modoVarios() ? this.diasVarios() : this.diaUnico()));

  // Primer día que se puede elegir: hoy, o el de la función que se modifica si se cambia la serie desde ahí;
  // y nunca antes del estreno
  fechaMinima = computed(() => {
    const base = this.funcionBase();
    const desde = base && this.modoVarios() ? partesAr(base.inicio).fecha : hoyAr();
    const estreno = this.pelicula()?.fecha_estreno ?? '';
    return estreno > desde ? estreno : desde;
  });

  // ---- Horarios ----
  horas = signal<string[]>([]); // 'HH:mm', ordenados. Al modificar es uno solo
  nuevaHora = signal('');

  // ---- Película y preventa ----
  pelicula = computed(() => this.peliculas().find((p) => p.id === this.model().pelicula_id) ?? null);
  sinEstrenar = computed(() => (this.pelicula()?.fecha_estreno ?? '') > hoyAr());

  // Los días y el precio de preventa se configuran en la película; acá solo se marca si estas funciones la tienen.
  // Después del estreno no cambia nada, así que tampoco se muestra.
  preventa = computed(() => {
    const p = this.pelicula();
    if (!p || !tienePreventa(p) || !this.sinEstrenar()) return null;
    return { desde: sumarDias(p.fecha_estreno, -p.dias_preventa), precio: p.precio_preventa };
  });

  // ---- Resumen ----
  cantidad = computed(() => this.fechas().length * this.horas().length);

  // Todo lo que impide guardar, en lenguaje claro
  faltantes = computed<string[]>(() => {
    const m = this.model();
    const faltan: string[] = [];

    if (!m.pelicula_id) faltan.push('Elegí una película');
    if (!((m.precio_base ?? 0) > 0)) faltan.push('Ingresá un precio mayor a 0');
    if (this.fechas().length === 0) faltan.push(this.modoVarios() ? 'Marcá al menos un día' : 'Elegí el día');

    // una hora escrita que no se agregó se perdería sin que nadie lo note
    if (this.nuevaHora()) faltan.push(`Tocá "Agregar" para sumar el horario ${this.nuevaHora()}, o borralo`);
    else if (this.horas().length === 0) faltan.push(this.esEdicion() ? 'Elegí el horario' : 'Agregá al menos un horario');

    if (this.horas().some((h) => Number(h.slice(3)) % 5 !== 0)) faltan.push('El horario tiene que ser múltiplo de 5 minutos');

    if (!this.esEdicion()) {
      const ahora = partesAr(new Date().toISOString());
      const pasadas = this.fechas().includes(ahora.fecha) ? this.horas().filter((h) => h <= ahora.hora) : [];
      if (pasadas.length > 0) faltan.push(`Hoy ya pasó el horario de las ${pasadas.join(', ')}: sacalo o destildá el día de hoy`);
    }
    return faltan;
  });

  // ---- Cambios sin guardar ----
  // Se compara todo lo elegido con una "foto" de cuando se abrió la pantalla: no importa con qué control se cambió
  private estado = computed(() =>
    JSON.stringify([this.model(), this.alcance(), this.diaUnico(), this.diasVarios(), this.horas(), this.nuevaHora()]),
  );
  private estadoInicial = signal('');

  // Vuelve a las funciones de la película desde la que se llegó, o al listado
  rutaVolver = computed(() => {
    const id = this.funcionBase()?.pelicula_id ?? this.route.snapshot.queryParamMap.get('pelicula');
    return id ? ['/admin/funciones/pelicula', id] : ['/admin/funciones'];
  });

  async ngOnInit() {
    this.estadoInicial.set(this.estado());
    this.cargando.set(true);
    try {
      this.peliculas.set(await this.peliculasService.getAll(true));

      const params = this.route.snapshot.queryParamMap;
      const id = params.get('id');
      const peliculaId = params.get('pelicula');
      if (id) await this.cargarFuncion(id);
      else if (peliculaId && this.peliculas().some((p) => p.id === peliculaId)) this.elegirPelicula(peliculaId);
    } catch (e: any) {
      this.errorMsg.set(e?.message ?? 'No se pudo cargar la información');
    } finally {
      this.estadoInicial.set(this.estado());
      this.cargando.set(false);
    }
  }

  private async cargarFuncion(id: string) {
    const funcion = await this.funcionService.getById(id);
    const { fecha, hora } = partesAr(funcion.inicio);

    // si es parte de una serie, se precargan los días de esta función en adelante
    const serie = funcion.serie_id ? await this.funcionService.getSerieDesde(funcion.serie_id, funcion.inicio) : [];

    this.model.set({
      pelicula_id: funcion.pelicula_id,
      formato: funcion.salas.formato,
      idioma: funcion.idioma,
      precio_base: funcion.precio_base,
      con_preventa: funcion.con_preventa,
    });
    this.diaUnico.set([fecha]);
    this.diasVarios.set(serie.map((s) => partesAr(s.inicio).fecha));
    this.horas.set([hora]);
    this.funcionBase.set(funcion);
  }

  elegirPelicula(pelicula_id: string) {
    const nueva = this.peliculas().find((p) => p.id === pelicula_id);
    // si la película tiene preventa configurada, se propone usarla
    this.model.update((m) => ({ ...m, pelicula_id, con_preventa: !!nueva && tienePreventa(nueva) }));

    // los días anteriores al estreno de la película nueva ya no valen
    const validos = (dias: string[]) => dias.filter((d) => d >= (nueva?.fecha_estreno ?? ''));
    this.diaUnico.update(validos);
    this.diasVarios.update(validos);
  }

  elegirFormato(formato: FormatoSala) {
    this.model.update((m) => ({ ...m, formato }));
  }

  elegirIdioma(idioma: IdiomaFuncion) {
    this.model.update((m) => ({ ...m, idioma }));
  }

  elegirDias(dias: string[]) {
    (this.modoVarios() ? this.diasVarios : this.diaUnico).set(dias);
  }

  agregarHora() {
    const hora = this.nuevaHora();
    if (!hora) return;
    this.horas.update((lista) => [...new Set([...lista, hora])].sort());
    this.nuevaHora.set('');
  }

  quitarHora(hora: string) {
    this.horas.update((lista) => lista.filter((h) => h !== hora));
  }

  // canDeactivate: si hay cambios sin guardar, se pide confirmación antes de salir
  puedeSalir(): boolean {
    return confirmarDescartar(this.estado() !== this.estadoInicial());
  }

  // Las funciones de la serie que no están en las fechas nuevas se cancelan. Si alguna tenía compras,
  // se le muestra al admin cuántas y cómo se compensan antes de seguir.
  private async confirmarCancelaciones(fechas: string[]): Promise<boolean> {
    const base = this.funcionBase();
    if (!base?.serie_id) return true;

    const serie = await this.funcionService.getSerieDesde(base.serie_id, base.inicio);
    const aCancelar = serie.filter((s) => !fechas.includes(partesAr(s.inicio).fecha));
    if (aCancelar.length === 0) return true;

    const resumen = await this.funcionService.resumenCancelacion(aCancelar.map((s) => s.id));
    const afectadas = resumen.compras_con_cuenta + resumen.compras_anonimas;
    if (afectadas === 0) return true;

    return confirm(
      `Al sacar estos días se cancelan ${aCancelar.length} función(es) de la serie.

${textoResumenCancelacion(resumen)}

¿Querés continuar?`,
    );
  }

  async guardar(event: Event) {
    event.preventDefault();
    this.errorMsg.set('');
    this.intentoEnvio.set(true);

    // Si falta algo no se guarda: el resumen lo muestra en rojo
    if (this.faltantes().length > 0 || this.guardando()) return;

    const m = this.model();
    const pelicula = this.pelicula();
    const fechas = this.fechas();
    const base = this.funcionBase();
    const datos = {
      ...m,
      precio_base: m.precio_base!, // faltantes ya controló que esté cargado
      con_preventa: m.con_preventa && !!pelicula && tienePreventa(pelicula),
      fechas,
    };

    this.guardando.set(true);
    try {
      if (base) {
        // Sacar días de una serie cancela esas funciones: si tenían entradas vendidas, el admin lo confirma
        if (this.modoVarios() && !(await this.confirmarCancelaciones(fechas))) return;
        await this.funcionService.modificarVarias({
          ...datos,
          funcion_id: base.id,
          alcance: this.alcance(),
          hora: this.horas()[0],
        });
      } else {
        await this.funcionService.crearVarias({ ...datos, horas: this.horas() });
      }

      this.estadoInicial.set(this.estado()); // ya se guardó: salir no es perder cambios
      this.router.navigate(['/admin/funciones/pelicula', m.pelicula_id]);
    } catch (e: any) {
      this.errorMsg.set(e?.message ?? 'No se pudo guardar la función');
    } finally {
      this.guardando.set(false);
    }
  }
}

function tienePreventa(p: PeliculaModel): boolean {
  return p.dias_preventa > 0 && p.precio_preventa > 0;
}
