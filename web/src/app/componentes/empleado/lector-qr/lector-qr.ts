import { afterNextRender, Component, DestroyRef, ElementRef, inject, output, signal, viewChild } from '@angular/core';
import { CREAR_LECTOR, esCodigoCompra } from '../../../utilidades/leer-qr';

const CADA_CUANTO = 150; // milisegundos entre una búsqueda y la siguiente

// Prende la cámara y busca el QR de una entrada. Existe solo mientras se escanea: la pantalla lo crea para empezar y lo saca al
// terminar, y al sacarlo se apaga la cámara. Así no puede quedar prendida, tampoco si se cambia de pantalla.
@Component({
  selector: 'app-lector-qr',
  styleUrl: './lector-qr.css',
  templateUrl: './lector-qr.html',
})
export class LectorQr {
  leido = output<string>(); // el código de la entrada
  fallo = output<string>(); // no se pudo usar la cámara: el mensaje para mostrar

  aviso = signal('Abriendo la cámara...');

  private crearLector = inject(CREAR_LECTOR);
  private video = viewChild.required<ElementRef<HTMLVideoElement>>('video');
  private camara?: MediaStream;
  private reloj?: ReturnType<typeof setTimeout>;
  private cerrado = false;

  constructor() {
    afterNextRender(() => void this.abrir()); // recién ahí existe el <video>
    inject(DestroyRef).onDestroy(() => this.apagar());
  }

  private async abrir() {
    try {
      // El navegador solo da acceso a la cámara en https o en localhost: si no, mediaDevices no existe
      if (!navigator.mediaDevices) throw new DOMException('Sin https', 'SecurityError');
      const [camara, leer] = await Promise.all([this.pedirCamara(), this.crearLector()]);
      if (this.cerrado) return;

      const video = this.video().nativeElement;
      video.srcObject = camara;
      await video.play();
      this.aviso.set('Apuntá al QR de la entrada');
      this.buscar(() => leer(video));
    } catch (e) {
      if (this.cerrado) return; // cerraron mientras se abría: no es un error
      this.apagar();
      this.fallo.emit(mensajeDeCamara(e));
    }
  }

  // Acá el navegador le pregunta a la persona si da permiso
  private async pedirCamara(): Promise<MediaStream> {
    this.camara = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: 'environment' }, // la de atrás, si hay más de una
      audio: false,
    });
    if (this.cerrado) this.apagar(); // cerraron antes de que contestaran el permiso
    return this.camara;
  }

  // setTimeout y no setInterval: la búsqueda siguiente se programa cuando termina esta, así no se acumulan en un celular lento
  private buscar(leer: () => string | null) {
    if (this.cerrado) return;
    const texto = leer();
    if (texto && esCodigoCompra(texto)) {
      this.apagar();
      this.leido.emit(texto);
      return;
    }
    if (texto) this.aviso.set('Ese QR no es de una entrada');
    this.reloj = setTimeout(() => this.buscar(leer), CADA_CUANTO);
  }

  private apagar() {
    this.cerrado = true;
    clearTimeout(this.reloj);
    this.camara?.getTracks().forEach((pista) => pista.stop());
  }
}

// Los nombres de los errores los define el navegador
function mensajeDeCamara(error: unknown): string {
  switch ((error as Error)?.name) {
    case 'NotAllowedError':
      return 'No hay permiso para usar la cámara. Habilitala en el navegador o escribí el código.';
    case 'NotFoundError':
      return 'No se encontró ninguna cámara. Escribí el código.';
    case 'NotReadableError':
      return 'La cámara está en uso en otra aplicación. Cerrala o escribí el código.';
    case 'SecurityError':
      return 'La cámara solo funciona con una conexión segura (https). Escribí el código.';
    default:
      return 'No se pudo abrir la cámara. Probá de nuevo o escribí el código.';
  }
}
