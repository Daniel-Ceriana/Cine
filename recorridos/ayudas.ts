import { expect, test as base, type BrowserContext, type BrowserContextOptions, type Page } from '@playwright/test';

// Playwright le da a cada prueba una `page`: una persona con su navegador vacío. `otraPersona` suma otra, con su propia sesión.
export const test = base.extend<{ otraPersona: (opciones?: BrowserContextOptions) => Promise<Page> }>({
  context: async ({ context }, usar) => {
    await preparar(context);
    await usar(context);
  },
  otraPersona: async ({ browser }, usar) => {
    const abiertos: BrowserContext[] = [];
    await usar(async (opciones) => {
      const contexto = await browser.newContext(opciones);
      abiertos.push(contexto);
      await preparar(contexto);
      return contexto.newPage();
    });
    for (const contexto of abiertos) await contexto.close();
  },
});
export { expect };

async function preparar(persona: BrowserContext) {
  // Cada una con su dirección, como en producción (api/src/auth/ip-del-pedido.ts). Si compartieran la de esta máquina, entre todas
  // pasarían el límite de pedidos por minuto y la API las frenaría.
  const numero = () => Math.floor(Math.random() * 256);
  await persona.setExtraHTTPHeaders({ 'cf-connecting-ip': `10.${numero()}.${numero()}.${numero()}` });
  // Las imágenes y las letras vienen de afuera, y no se prueban acá: sin ellas, una prueba no falla porque anduvo mal internet
  await persona.route(
    (url) => url.hostname !== 'localhost',
    (ruta) => ruta.abort(),
  );
}

export async function entrarComo(page: Page, rol: 'Cliente' | 'Admin') {
  await page.goto('/login');
  await page.getByRole('button', { name: rol, exact: true }).click();
  await page.waitForURL((url) => url.pathname !== '/login');
}

// Busca la película en la cartelera. El carrusel de más vendidas también tiene enlaces "Ver funciones": ese no es
export async function verFunciones(page: Page, pelicula: string) {
  await page.getByLabel('Buscar').fill(pelicula);
  await page.locator('.listado').getByRole('link', { name: 'Ver funciones' }).click();
}

// De la cartelera al mapa de butacas, como una persona. Elige el último día: esa función no va a empezar en el medio de la prueba.
export async function elegirFuncion(page: Page, pelicula: string) {
  await page.goto('/');
  await verFunciones(page, pelicula);
  await expect(page.getByRole('heading', { level: 1, name: pelicula })).toBeVisible();
  await page.getByRole('group', { name: 'Elegí un día' }).getByRole('button').last().click();
  await page.getByRole('link', { name: 'Elegir butacas' }).first().click();
  await expect(page.getByRole('group', { name: 'Mapa de butacas' })).toBeVisible();
}

export const butaca = (page: Page, codigo: string) => page.locator(`[data-codigo="${codigo}"]`);

// Toca las primeras libres y dice cuáles son. Los datos de la demo ya traen butacas vendidas, así que no hay códigos fijos.
export async function tocarButacasLibres(page: Page, cuantas: number): Promise<string[]> {
  const libres = page.locator('.butaca--libre[data-codigo]:not(.butaca--vip):not(.butaca--accesible)');
  const codigos = await libres.evaluateAll((botones) => botones.map((b) => (b as HTMLElement).dataset['codigo']!));
  const elegidas = codigos.slice(0, cuantas);
  for (const codigo of elegidas) {
    await butaca(page, codigo).click();
    await expect(butaca(page, codigo)).toHaveAttribute('aria-pressed', 'true');
  }
  return elegidas;
}

export const continuar = (page: Page) => page.getByRole('button', { name: 'Continuar' }).click();

// Le da al navegador una cámara que está mirando esta imagen. Se mueve un poco, como en la mano: con la imagen clavada en una posición
// exacta, jsQR no puede leer algunos códigos, y la prueba fallaría cada tanto por algo que con una cámara de verdad no pasa.
export async function apuntarCamaraA(page: Page, imagen: string) {
  await page.addInitScript((src) => {
    navigator.mediaDevices.getUserMedia = async () => {
      const foto = new Image();
      foto.src = src;
      await foto.decode();
      const lienzo = document.createElement('canvas');
      [lienzo.width, lienzo.height] = [1280, 720];
      const dibujo = lienzo.getContext('2d')!;
      const camara = lienzo.captureStream();
      let cuadro = 0;
      const reloj = setInterval(() => {
        if (camara.getTracks()[0].readyState === 'ended') return clearInterval(reloj); // la apagaron
        dibujo.fillStyle = '#888';
        dibujo.fillRect(0, 0, 1280, 720);
        const pulso = Math.sin(cuadro++ / 5); // va y viene entre -1 y 1
        dibujo.save();
        dibujo.translate(640 + pulso * 15, 360 + pulso * 8);
        dibujo.rotate(pulso * 0.05); // unos 3 grados
        dibujo.drawImage(foto, -190, -190, 380 + pulso * 20, 380 + pulso * 20);
        dibujo.restore();
      }, 50);
      return camara;
    };
  }, imagen);
}
