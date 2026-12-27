import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import type { Browser, Locator, Page } from '@playwright/test';

const RAIZ = fileURLToPath(new URL('../../', import.meta.url));

export interface Grabacion {
  page: Page;
  desde: number; // cuándo empezó el video
  archivo: string;
}

// Abre un navegador que se graba solo. A diferencia de las pruebas, acá sí se cargan los pósters y las letras.
export async function abrir(browser: Browser, archivo: string, width: number, height: number): Promise<Grabacion> {
  const size = { width, height };
  const contexto = await browser.newContext({ viewport: size, recordVideo: { dir: 'resultados/videos', size } });
  await contexto.addInitScript(dibujarPuntero);
  const page = await contexto.newPage();
  return { page, desde: Date.now(), archivo };
}

// El video no muestra el mouse: se dibuja un círculo que lo sigue y se achica al hacer clic
function dibujarPuntero() {
  addEventListener('DOMContentLoaded', () => {
    const puntero = document.createElement('div');
    puntero.style.cssText =
      'position:fixed;z-index:99999;width:22px;height:22px;margin:-11px;border-radius:50%;pointer-events:none;' +
      'background:#e0a526aa;border:2px solid #3a1519;transition:scale .12s;left:-50px;top:-50px';
    document.documentElement.append(puntero);
    addEventListener('mousemove', (e) => {
      puntero.style.left = `${e.clientX}px`;
      puntero.style.top = `${e.clientY}px`;
    });
    addEventListener('mousedown', () => (puntero.style.scale = '0.6'));
    addEventListener('mouseup', () => (puntero.style.scale = '1'));
  });
}

export const pausa = (page: Page, ms = 700) => page.waitForTimeout(ms);

// Lleva el mouse de a poco y hace clic, como una persona
export async function tocar(page: Page, boton: Locator) {
  await boton.scrollIntoViewIfNeeded();
  const { x, y, width, height } = (await boton.boundingBox())!;
  await page.mouse.move(x + width / 2, y + height / 2, { steps: 15 });
  await pausa(page, 250);
  await boton.click();
  await pausa(page);
}

// Cierra las grabaciones y arma docs/capturas/<nombre>.gif desde el momento `inicio`. Si son varias, quedan una al lado de la otra.
// ffmpeg corre en un contenedor que se borra al terminar: no hay que instalarlo.
export async function guardarGif(nombre: string, ancho: number, inicio: number, grabaciones: Grabacion[]) {
  const entradas: string[] = [];
  for (const { page, desde, archivo } of grabaciones) {
    await page.context().close(); // recién acá se termina de escribir el video
    await page.video()!.saveAs(`resultados/videos/${archivo}.webm`);
    entradas.push('-ss', String((inicio - desde) / 1000), '-i', `recorridos/resultados/videos/${archivo}.webm`);
  }
  const juntar = grabaciones.length > 1 ? `hstack=inputs=${grabaciones.length},` : '';
  // hqdn3d saca el ruido del video, que hace pesar más al GIF.
  // Un GIF tiene 256 colores: palettegen elige los de este video y paletteuse los aplica
  const filtro =
    `${juntar}hqdn3d=4:3:12:12,fps=8,scale=${ancho}:-1:flags=lanczos,split[a][b];` +
    '[a]palettegen=stats_mode=diff[p];[b][p]paletteuse=dither=none:diff_mode=rectangle';
  const ffmpeg = ['ffmpeg', '-y', '-loglevel', 'error', ...entradas, '-filter_complex', filtro, `docs/capturas/${nombre}.gif`];
  execFileSync(
    'docker',
    ['run', '--rm', '-v', `${RAIZ}:/repo`, '-w', '/repo', 'alpine:3', 'sh', '-c', 'apk add -q ffmpeg && exec "$@"', 'sh', ...ffmpeg],
    { stdio: 'inherit' },
  );
}
