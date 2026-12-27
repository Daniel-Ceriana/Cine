import { expect, test, type Page } from '@playwright/test';
import { butaca, elegirFuncion } from '../ayudas';
import { abrir, guardarGif, pausa, tocar } from './grabar';

// Butacas libres de la fila C, desde la 11: se ven en las dos pantallas
async function elegirLibres(page: Page, cuantas: number) {
  const libres = page.locator('.butaca--libre[data-codigo^="C"]');
  await expect(libres.first()).toBeVisible();
  const codigos = await libres.evaluateAll((botones) => botones.map((b) => (b as HTMLElement).dataset['codigo']!));
  return codigos.filter((codigo) => Number(codigo.slice(1)) > 10).slice(0, cuantas);
}

test('compra completa', async ({ browser }) => {
  const grabacion = await abrir(browser, 'compra', 1120, 700);
  const { page } = grabacion;
  await page.goto('/');
  await page.waitForLoadState('networkidle'); // los pósters
  const inicio = Date.now();
  await pausa(page, 1200);

  await tocar(page, page.getByLabel('Buscar'));
  await page.getByLabel('Buscar').pressSequentially('Pochoclo', { delay: 80 });
  await pausa(page);
  await tocar(page, page.locator('.listado').getByRole('link', { name: 'Ver funciones' }));
  await tocar(page, page.getByRole('group', { name: 'Elegí un día' }).getByRole('button').last());
  await tocar(page, page.getByRole('link', { name: 'Elegir butacas' }).first());

  const codigos = await elegirLibres(page, 2);
  for (const codigo of codigos) await tocar(page, butaca(page, codigo));
  await tocar(page, page.getByRole('button', { name: 'Continuar' }));

  await tocar(page, page.getByRole('button', { name: /^Sumar: / }).first());
  await tocar(page, page.getByRole('button', { name: 'Continuar' }));

  await tocar(page, page.getByLabel('Nombre', { exact: true }));
  await page.getByLabel('Nombre', { exact: true }).pressSequentially('Vera Visitante', { delay: 50 });
  await tocar(page, page.getByLabel('Email'));
  await page.getByLabel('Email').pressSequentially('vera@example.com', { delay: 50 });
  await tocar(page, page.getByRole('button', { name: 'Pagar' }));

  await expect(page.getByAltText('Código QR de la entrada')).toBeVisible();
  await pausa(page, 3500);
  await guardarGif('compra', 800, inicio, [grabacion]);
});

test('mapa en vivo', async ({ browser }) => {
  const una = await abrir(browser, 'mapa-una', 900, 700);
  const otra = await abrir(browser, 'mapa-otra', 400, 700);
  await elegirFuncion(una.page, 'Guardianes del Bosque Azul');
  await otra.page.goto(una.page.url());
  const codigos = await elegirLibres(una.page, 3);
  await expect(butaca(otra.page, codigos[0])).toBeVisible();
  // Sin el encabezado entra más del mapa
  for (const { page } of [una, otra]) await page.getByText('Elegí hasta 8 butacas').evaluate((texto) => texto.scrollIntoView());
  await pausa(una.page);
  const inicio = Date.now();
  await pausa(una.page, 1200);

  for (const codigo of codigos) await tocar(una.page, butaca(una.page, codigo));
  await tocar(una.page, una.page.getByRole('button', { name: 'Continuar' }));
  await expect(butaca(otra.page, codigos[0])).toHaveClass(/butaca--reservada/);
  await pausa(una.page, 2500);

  una.page.on('dialog', (pregunta) => pregunta.accept());
  await tocar(una.page, una.page.getByRole('button', { name: 'Cancelar compra' }));
  await expect(butaca(otra.page, codigos[0])).toHaveClass(/butaca--libre/);
  await pausa(una.page, 2500);
  await guardarGif('mapa-en-vivo', 900, inicio, [una, otra]);
});
