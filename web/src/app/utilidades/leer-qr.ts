import { InjectionToken } from '@angular/core';

const LADO_MAXIMO = 640; // en píxeles. Un QR nítido se lee igual de bien, y con menos píxeles se busca más rápido

// 'K7Q2-9XMD': así son los códigos de las compras
const FORMA_CODIGO = /^[A-Z0-9]{4}-[A-Z0-9]{4}$/;

export function esCodigoCompra(texto: string): boolean {
  return FORMA_CODIGO.test(texto);
}

// Busca un QR en lo que muestra el video en ese momento: da el texto, o null si no hay ninguno
export type LeerQr = (video: HTMLVideoElement) => string | null;

// Prepara la lectura y devuelve la función que lee. La librería se carga recién acá (import dinámico) para no engordar el paquete
// inicial.
async function crearLector(): Promise<LeerQr> {
  const { default: jsQR } = await import('jsqr');
  const lienzo = document.createElement('canvas'); // no se ve: solo sirve para sacarle una foto al video
  const dibujo = lienzo.getContext('2d', { willReadFrequently: true })!;

  return (video) => {
    if (!video.videoWidth) return null; // la cámara todavía no mandó la primera imagen
    const escala = Math.min(1, LADO_MAXIMO / Math.max(video.videoWidth, video.videoHeight));
    lienzo.width = Math.round(video.videoWidth * escala);
    lienzo.height = Math.round(video.videoHeight * escala);
    dibujo.drawImage(video, 0, 0, lienzo.width, lienzo.height);
    const { data, width, height } = dibujo.getImageData(0, 0, lienzo.width, lienzo.height);
    // Los QR de las entradas son oscuros sobre blanco: no hace falta buscarlos también al revés
    return jsQR(data, width, height, { inversionAttempts: 'dontInvert' })?.data ?? null;
  };
}

// El componente lo pide con inject() en vez de importarlo, así las pruebas pueden darle uno de mentira: ahí no hay cámara
export const CREAR_LECTOR = new InjectionToken('CREAR_LECTOR', { factory: () => crearLector });
