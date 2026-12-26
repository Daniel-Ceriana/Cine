import { Component, computed, input, model, signal } from '@angular/core';

// Botón para elegir una imagen, para los formularios de productos y combos (las películas usan selector-galeria).
//   <app-selector-imagen [(url)]="previewUrl" [(archivo)]="archivo" />
// `url` es lo que se muestra en la vista previa: la imagen guardada o, al elegir otra, una dirección temporal.
// `archivo` es lo que hay que subir al guardar (null = no se cambió).
@Component({
  selector: 'app-selector-imagen',
  styleUrl: './selector-imagen.css',
  templateUrl: './selector-imagen.html',
})
export class SelectorImagen {
  url = model('');
  archivo = model<File | null>(null);
  ayuda = input('');

  protected errorMsg = signal('');
  protected detalle = computed(() => this.archivo()?.name ?? this.ayuda());

  protected elegir(event: Event) {
    const archivo = (event.target as HTMLInputElement).files?.[0];
    if (!archivo) return; // cerró el diálogo sin elegir: queda la que estaba

    if (!archivo.type.startsWith('image/')) {
      this.errorMsg.set('El archivo elegido no es una imagen');
      return;
    }
    this.errorMsg.set('');
    this.archivo.set(archivo);
    this.url.set(URL.createObjectURL(archivo));
  }
}
