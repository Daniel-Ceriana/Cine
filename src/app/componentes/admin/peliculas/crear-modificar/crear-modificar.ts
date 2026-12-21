import { Component, inject, signal, computed, OnInit } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { form, FormField } from '@angular/forms/signals';
import { PeliculaModelForm, Genero } from '../../../../modelos/pelicula-model';
import { PeliculaService } from '../../../../services/peliculas-service';
import { textoResumenCancelacion } from '../../../../utilidades/resumen-cancelacion';
import { hoyAr, sumarDias } from '../../../../utilidades/fechas-ar';
import { ConfirmarSalida, confirmarDescartar } from '../../../../guards/salida-guard';
import { SelectorFecha } from '../../../compartido/selector-fecha/selector-fecha';
import { DuracionPipe } from '../../../../pipes/comunes/duracion.pipe';
import { FechaNumericaPipe } from '../../../../pipes/comunes/fecha-numerica.pipe';
import { PesosPipe } from '../../../../pipes/comunes/pesos.pipe';
import { RestriccionEdadPipe } from '../../../../pipes/pelicula/restriccion-edad.pipe';

const MAX_SINOPSIS = 1000;

// Crear o modificar una película. A la izquierda se cargan los datos; a la derecha, la vista previa muestra
// cómo va a quedar la tarjeta y qué falta para guardar.
@Component({
  imports: [FormField, RouterLink, SelectorFecha, DuracionPipe, FechaNumericaPipe, PesosPipe, RestriccionEdadPipe],
  selector: 'app-crear-modificar',
  styleUrls: ['../../estilosAdmin/form-admin.css', './crear-modificar.css'],
  templateUrl: './crear-modificar.html',
})
export class CrearModificar implements OnInit, ConfirmarSalida {
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private peliculasService = inject(PeliculaService);

  readonly edades = ['0', '13', '18'];
  readonly maxSinopsis = MAX_SINOPSIS;

  errorMsg = signal('');
  cargando = signal(false);
  guardando = signal(false);
  intentoEnvio = signal(false);

  peliculaId = signal<string | null>(null);
  esEdicion = computed(() => this.peliculaId() !== null);
  private estrenoOriginal = '';

  private archivo = signal<File | null>(null);
  nombreArchivo = computed(() => this.archivo()?.name ?? '');
  previewUrl = signal('');

  generos = signal<Genero[]>([]);
  generosElegidos = signal<number[]>([]);
  nombresGeneros = computed(() => this.generos().filter((g) => this.generosElegidos().includes(g.id)).map((g) => g.nombre));

  private model = signal<PeliculaModelForm>({
    nombre: '',
    sinopsis: '',
    imagen_url: '',
    duracion_minutos: null,
    restriccion_edad: '0',
    fecha_estreno: '',
    con_preventa: false,
    precio_preventa: null,
    dias_preventa: null,
    activa: true,
    destacada: false,
  });
  peliculaForm = form(this.model);

  yaEstrenada = computed(() => !!this.model().fecha_estreno && this.model().fecha_estreno <= hoyAr());

  // Desde qué día se vendería con la preventa cargada; vacío mientras falten datos
  inicioPreventa = computed(() => {
    const { fecha_estreno, dias_preventa } = this.model();
    return fecha_estreno && esEnteroPositivo(dias_preventa) ? sumarDias(fecha_estreno, -dias_preventa!) : '';
  });

  // Todo lo que impide guardar, en lenguaje claro
  faltantes = computed<string[]>(() => {
    const m = this.model();
    const nombre = m.nombre.trim().length;
    const sinopsis = m.sinopsis.trim().length;
    const faltan: string[] = [];

    if (nombre < 2 || nombre > 100) faltan.push('Nombre: entre 2 y 100 caracteres');
    if (sinopsis < 10) faltan.push('Sinopsis: al menos 10 caracteres');
    if (sinopsis > MAX_SINOPSIS) faltan.push(`Sinopsis: como máximo ${MAX_SINOPSIS} caracteres`);
    if (!esEnteroPositivo(m.duracion_minutos)) faltan.push('Duración: minutos enteros, mayor a 0');
    if (!this.previewUrl()) faltan.push('Elegí la imagen del póster');
    if (!m.fecha_estreno) faltan.push('Elegí la fecha de estreno');
    if (m.con_preventa) {
      if (!esEnteroPositivo(m.dias_preventa)) faltan.push('Preventa: cuántos días antes (número entero)');
      if (!((m.precio_preventa ?? 0) > 0)) faltan.push('Preventa: un precio mayor a 0');
    }
    return faltan;
  });

  // Cambios sin guardar: se compara todo con una "foto" de cuando se abrió la pantalla (también géneros e imagen)
  private estado = computed(() =>
    JSON.stringify([this.model(), [...this.generosElegidos()].sort((a, b) => a - b), this.previewUrl()]),
  );
  private estadoInicial = signal('');

  async ngOnInit() {
    this.estadoInicial.set(this.estado());
    this.cargando.set(true);
    try {
      this.generos.set(await this.peliculasService.getGeneros());

      const id = this.route.snapshot.queryParamMap.get('id');
      if (id) await this.cargarPelicula(id);
    } catch (e: any) {
      this.errorMsg.set(e?.message ?? 'No se pudo cargar la película');
    } finally {
      this.estadoInicial.set(this.estado());
      this.cargando.set(false);
    }
  }

  private async cargarPelicula(id: string) {
    const [pelicula, generos] = await Promise.all([
      this.peliculasService.getById(id),
      this.peliculasService.getGeneroIdsDePelicula(id),
    ]);
    const conPreventa = pelicula.dias_preventa > 0;

    this.model.set({
      nombre: pelicula.nombre,
      sinopsis: pelicula.sinopsis,
      imagen_url: pelicula.imagen_url,
      duracion_minutos: pelicula.duracion_minutos,
      restriccion_edad: String(pelicula.restriccion_edad),
      fecha_estreno: pelicula.fecha_estreno,
      con_preventa: conPreventa,
      precio_preventa: conPreventa ? pelicula.precio_preventa : null,
      dias_preventa: conPreventa ? pelicula.dias_preventa : null,
      activa: pelicula.activa,
      destacada: pelicula.destacada,
    });
    this.estrenoOriginal = pelicula.fecha_estreno;
    this.generosElegidos.set(generos);
    this.previewUrl.set(pelicula.imagen_url);
    this.peliculaId.set(id);
  }

  // canDeactivate: si hay cambios sin guardar, se pide confirmación antes de salir
  puedeSalir(): boolean {
    return confirmarDescartar(this.estado() !== this.estadoInicial());
  }

  elegirEdad(restriccion_edad: string) {
    this.model.update((m) => ({ ...m, restriccion_edad }));
  }

  alternarGenero(id: number) {
    this.generosElegidos.update((ids) => (ids.includes(id) ? ids.filter((g) => g !== id) : [...ids, id]));
  }

  elegirImagen(event: Event) {
    const archivo = (event.target as HTMLInputElement).files?.[0];
    if (!archivo) return; // cerró el diálogo sin elegir: queda la que estaba

    if (!archivo.type.startsWith('image/')) {
      this.errorMsg.set('El archivo elegido no es una imagen');
      return;
    }
    this.errorMsg.set('');
    this.archivo.set(archivo);
    this.previewUrl.set(URL.createObjectURL(archivo)); // dirección temporal para verla antes de subirla
  }

  // Si el estreno se pasa a una fecha posterior, la base cancela (con compensación) las funciones que queden
  // antes de esa fecha. Antes de guardar se le muestra al admin cuántas son y a quién afecta.
  private async confirmarPostergacion(): Promise<boolean> {
    const id = this.peliculaId();
    const nueva = this.model().fecha_estreno;
    if (!id || !this.estrenoOriginal || nueva <= this.estrenoOriginal) return true;

    const resumen = await this.peliculasService.resumenPostergarEstreno(id, nueva);
    if (!resumen.funciones) return true;

    return confirm(
      `Al postergar el estreno se cancelan ${resumen.funciones} función(es) anteriores a la nueva fecha.\n\n` +
        `${textoResumenCancelacion(resumen)}\n\n¿Querés continuar?`,
    );
  }

  async guardar(event: Event) {
    event.preventDefault();
    this.errorMsg.set('');
    this.intentoEnvio.set(true);

    // Si falta algo no se guarda: la lista lo muestra en rojo
    if (this.faltantes().length > 0 || this.guardando()) return;

    this.guardando.set(true);
    try {
      // Postergar el estreno cancela las funciones que queden antes de la nueva fecha: se confirma con los números
      if (!(await this.confirmarPostergacion())) return;

      const { con_preventa, ...m } = this.model();
      const archivo = this.archivo();
      const datos = {
        ...m,
        nombre: m.nombre.trim(),
        sinopsis: m.sinopsis.trim(),
        imagen_url: archivo ? await this.peliculasService.subirImagen(archivo) : m.imagen_url,
        duracion_minutos: m.duracion_minutos!, // faltantes ya controló que esté cargada
        restriccion_edad: Number(m.restriccion_edad),
        dias_preventa: con_preventa ? m.dias_preventa! : 0,
        precio_preventa: con_preventa ? m.precio_preventa! : 0,
      };

      const id = this.peliculaId();
      const guardada = id ? await this.peliculasService.modificar(id, datos) : await this.peliculasService.crear(datos);

      // Si después fallan los géneros, al reintentar se modifica esta película en vez de crear otra igual
      this.peliculaId.set(guardada.id);
      this.estrenoOriginal = guardada.fecha_estreno;
      await this.peliculasService.setGeneros(guardada.id, this.generosElegidos());

      this.estadoInicial.set(this.estado()); // ya se guardó: salir no es perder cambios
      this.router.navigate(['/admin/peliculas']);
    } catch (e: any) {
      this.errorMsg.set(e?.message ?? 'No se pudo guardar la película');
    } finally {
      this.guardando.set(false);
    }
  }
}

function esEnteroPositivo(n: number | null): boolean {
  return Number.isInteger(n) && n! > 0;
}
