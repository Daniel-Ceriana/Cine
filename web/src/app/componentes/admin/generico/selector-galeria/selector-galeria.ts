import { afterNextRender, Component, computed, ElementRef, inject, Injector, input, model, signal, viewChild } from '@angular/core';
import type { CarpetaImagen, Imagen } from '@picture-house/compartido';
import { Auth } from '../../../../services/auth';
import { ImagenService } from '../../../../services/imagen-service';

const TIPOS = ['image/jpeg', 'image/png', 'image/webp'];
const MAXIMO_BYTES = 2 * 1024 * 1024; // el mismo límite que la API

// Botón que abre la galería de imágenes aprobadas para elegir una.
//   <app-selector-galeria carpeta="peliculas" [(url)]="previewUrl" />
// `url` es la imagen elegida. Subir una nueva la agrega a la galería y la elige; solo puede el propietario.
@Component({
  selector: 'app-selector-galeria',
  styleUrl: './selector-galeria.css',
  templateUrl: './selector-galeria.html',
})
export class SelectorGaleria {
  private imagenService = inject(ImagenService);
  private auth = inject(Auth);
  private injector = inject(Injector);

  carpeta = input.required<CarpetaImagen>();
  url = model('');
  ayuda = input('');

  protected abierta = signal(false);
  protected imagenes = signal<Imagen[]>([]);
  protected cargando = signal(false);
  protected subiendo = signal(false);
  protected errorMsg = signal('');

  // Solo decide qué se muestra: quien lo hace cumplir es la API
  protected puedeSubir = computed(() => this.auth.perfil()?.tipo === 'propietario');

  private boton = viewChild.required<ElementRef<HTMLButtonElement>>('boton');

  protected async alternar() {
    this.abierta.update((a) => !a);
    if (this.abierta()) await this.cargar();
  }

  protected async cargar() {
    this.errorMsg.set('');
    this.cargando.set(true);
    try {
      this.imagenes.set(await this.imagenService.getGaleria(this.carpeta()));
    } catch (e: any) {
      this.errorMsg.set(e?.message ?? 'No se pudo cargar la galería');
    } finally {
      this.cargando.set(false);
    }
  }

  protected elegir(imagen: Imagen) {
    this.url.set(imagen.url);
    this.abierta.set(false);
    // El botón que tenía el foco desaparece con la galería: se lo devuelve al que la abrió, para no perder el lugar
    afterNextRender(() => this.boton().nativeElement.focus(), { injector: this.injector });
  }

  protected async subir(event: Event) {
    const entrada = event.target as HTMLInputElement;
    const archivo = entrada.files?.[0];
    entrada.value = ''; // si no, volver a elegir el mismo archivo después de un error no avisa del cambio
    if (!archivo || this.subiendo()) return;

    // La API vuelve a controlar las dos cosas; acá es para avisar sin esperar la subida
    if (!TIPOS.includes(archivo.type)) return this.errorMsg.set('La imagen tiene que ser JPG, PNG o WebP');
    if (archivo.size > MAXIMO_BYTES) return this.errorMsg.set('La imagen no puede pesar más de 2 MB');

    this.errorMsg.set('');
    this.subiendo.set(true);
    try {
      const imagen = await this.imagenService.subir(this.carpeta(), archivo);
      this.imagenes.update((lista) => [imagen, ...lista]);
      this.elegir(imagen);
    } catch (e: any) {
      this.errorMsg.set(e?.message ?? 'No se pudo subir la imagen');
    } finally {
      this.subiendo.set(false);
    }
  }
}
