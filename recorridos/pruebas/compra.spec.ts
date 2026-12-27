import { butaca, continuar, elegirFuncion, expect, test, tocarButacasLibres } from '../ayudas';

test('comprar sin cuenta, de la cartelera a la entrada', async ({ page }) => {
  await elegirFuncion(page, 'Pochoclo Galáctico');
  const butacas = await tocarButacasLibres(page, 2);
  await continuar(page);

  const candy = page.getByRole('button', { name: /^Sumar: / }).first();
  const producto = (await candy.getAttribute('aria-label'))!.replace('Sumar: ', '');
  await candy.click();
  await continuar(page);

  // Falta completar los datos: lo dice y no cobra
  await page.getByRole('button', { name: 'Pagar' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Falta completar' })).toContainText('tu nombre, un email válido');
  await page.getByLabel('Nombre', { exact: true }).fill('Vera Visitante');
  await page.getByLabel('Email').fill('vera@example.com');

  await page.reload(); // recargar no pierde nada
  await expect(page.getByLabel('Email')).toHaveValue('vera@example.com');
  const total = await page.locator('.barra__total').textContent();
  await page.getByRole('button', { name: 'Pagar' }).click();

  await expect(page.getByText('¡Listo! Nos vemos en el cine')).toBeVisible();
  const entrada = page.locator('.entrada');
  await expect(entrada).toContainText(butacas.join(', '));
  await expect(entrada).toContainText(`1 × ${producto}`);
  await expect(entrada).toContainText(total!);
  await expect(page.getByAltText('Código QR de la entrada')).toBeVisible();
  const codigo = (await page.locator('.entrada__codigo').textContent())!.trim();
  expect(codigo).toMatch(/^[A-Z0-9]{4}-[A-Z0-9]{4}$/);

  const descarga = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Descargar en PDF' }).click();
  expect((await descarga).suggestedFilename()).toMatch(/\.pdf$/);

  // Sin cuenta, la entrada se recupera con el código y el email
  await page.goto('/mi-entrada');
  await page.getByLabel(/Código/).fill(codigo);
  await page.getByLabel(/Email/).fill('vera@example.com');
  await page.getByRole('button', { name: /Buscar/ }).click();
  await expect(page.getByText('Pochoclo Galáctico')).toBeVisible();
});

test('iniciar sesión en el medio de la compra no pierde lo elegido', async ({ page }) => {
  await elegirFuncion(page, 'Rollo Perdido');
  const [codigo] = await tocarButacasLibres(page, 1);
  await continuar(page);
  await page.getByRole('button', { name: 'Seguir sin candy' }).click();

  await page.getByRole('button', { name: 'Iniciar sesión' }).click();
  await page.getByRole('button', { name: 'Cliente', exact: true }).click();

  // Vuelve al pago, con los beneficios de la cuenta y la misma butaca
  await page.waitForURL('**/comprar/*/pago');
  await expect(page.getByRole('switch', { name: /Usar mis puntos/ })).toBeVisible();
  await expect(page.locator('app-resumen-compra:visible')).toContainText(`(${codigo})`);

  await page.getByRole('button', { name: /^(Pagar|Confirmar)$/ }).click();
  await expect(page.getByText('¡Listo! Nos vemos en el cine')).toBeVisible();
  const entrada = (await page.locator('.entrada__codigo').textContent())!.trim();
  await page.goto('/perfil'); // abre en "Mis compras"
  const compra = page.locator('.compra', { hasText: 'Rollo Perdido' }).filter({ hasText: `Butacas: ${codigo}` });
  await compra.getByRole('button', { name: 'Ver entrada' }).click();
  await expect(compra).toContainText(entrada);
});

test('lo que toma una persona, la otra lo ve en su mapa sin recargar', async ({ page, otraPersona }) => {
  const otra = await otraPersona();
  await elegirFuncion(page, 'Guardianes del Bosque Azul');
  await otra.goto(page.url());
  await expect(butaca(otra, 'A6')).toBeVisible();

  const [codigo] = await tocarButacasLibres(page, 1);
  await expect(butaca(otra, codigo)).toHaveClass(/butaca--libre/); // elegida todavía no es reservada
  await continuar(page);
  await expect(butaca(otra, codigo)).toHaveClass(/butaca--reservada/);

  await butaca(otra, codigo).click();
  await expect(otra.getByText(`La butaca ${codigo} no está disponible.`)).toBeVisible();

  page.on('dialog', (pregunta) => pregunta.accept());
  await page.getByRole('button', { name: 'Cancelar compra' }).click();
  await expect(butaca(otra, codigo)).toHaveClass(/butaca--libre/);
});
