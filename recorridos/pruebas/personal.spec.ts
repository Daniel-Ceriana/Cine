import { devices } from '@playwright/test';
import { apuntarCamaraA, entrarComo, expect, test, verFunciones } from '../ayudas';

test('escanear una entrada con el celular: la primera vez entra, la segunda no', async ({ page, otraPersona }) => {
  // En la computadora, el QR de una entrada de ejemplo
  await entrarComo(page, 'Admin');
  await page.goto('/entradas');
  await page.getByRole('button', { name: 'Mostrar su QR' }).click();
  const qr = page.getByAltText(/^QR del código/);
  const codigo = (await qr.getAttribute('alt'))!.replace('QR del código ', '');

  // En el celular, la cámara que lo mira
  const celular = await otraPersona(devices['Pixel 7']);
  await apuntarCamaraA(celular, (await qr.getAttribute('src'))!);
  await entrarComo(celular, 'Admin');
  await celular.goto('/entradas');

  await celular.getByRole('button', { name: 'Escanear QR' }).click();
  await expect(celular.locator('.resultado')).toContainText('A nombre de');
  await expect(celular.locator('video')).toHaveCount(0); // leyó y apagó la cámara
  await celular.getByRole('button', { name: 'Confirmar ingreso' }).click();
  await expect(celular.locator('.resultado--ok')).toContainText(codigo);

  await celular.getByRole('button', { name: 'Escanear otro' }).click(); // la cámara sigue mirando el mismo QR
  await expect(celular.locator('.resultado--error')).toContainText(/ya/i);
  await expect(celular.getByRole('button', { name: 'Confirmar ingreso' })).toHaveCount(0);
});

test('una función que crea el administrador se puede comprar, y si la cancela ya no', async ({ page, otraPersona, request }) => {
  // Una película ya estrenada que hoy no se da
  const hoy = new Date().toISOString().slice(0, 10);
  const conFunciones = (await (await request.get('/api/funciones')).json()).map((f: { pelicula_id: string }) => f.pelicula_id);
  const peliculas: { id: string; nombre: string; fecha_estreno: string }[] = await (await request.get('/api/peliculas')).json();
  const pelicula = peliculas.find((p) => p.fecha_estreno < hoy && !conFunciones.includes(p.id))!;

  const visitante = await otraPersona();
  await visitante.goto('/');
  await verFunciones(visitante, pelicula.nombre);
  await expect(visitante.getByText('Por ahora no hay funciones')).toBeVisible();

  await entrarComo(page, 'Admin');
  await page.goto(`/admin/funciones/crear?pelicula=${pelicula.id}`);
  await expect(page.getByLabel('Película')).toHaveValue(pelicula.id);
  await page.getByLabel('Precio ($)').fill('4300');
  await page.getByRole('button', { name: 'Mes siguiente' }).click();
  await page.locator('app-calendario-dias .dia').filter({ hasText: /^\s*10\s*$/ }).click();
  await page.getByLabel('Horario de inicio').fill('19:35');
  await page.getByRole('button', { name: '+ Agregar' }).click();
  await page.getByRole('button', { name: 'Crear 1 función' }).click();
  await page.waitForURL('**/admin/funciones/pelicula/*');

  await visitante.reload();
  await expect(visitante.locator('.funcion')).toContainText('19:35');
  await expect(visitante.locator('.funcion')).toContainText('4.300');
  await visitante.getByRole('link', { name: 'Elegir butacas' }).click();
  await expect(visitante.locator('.butaca--libre[data-codigo]')).toHaveCount(518); // la sala entera, vacía

  page.on('dialog', (pregunta) => pregunta.accept());
  await page.getByRole('button', { name: 'Cancelar' }).click();
  await expect(page.getByText('Función cancelada')).toBeVisible();
  await visitante.goBack();
  await visitante.reload();
  await expect(visitante.getByText('Por ahora no hay funciones')).toBeVisible();
});
