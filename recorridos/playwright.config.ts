import { defineConfig, devices } from '@playwright/test';

const WEB = 'http://localhost:4201';
const enCi = !!process.env.CI;

export default defineConfig({
  testDir: './pruebas',
  outputDir: './resultados', // capturas y registro de lo que falló
  workers: 1, // de a una: todas usan la misma base
  forbidOnly: enCi, // un test.only olvidado dejaría afuera al resto sin que nadie se entere
  // Sin reintentos: una prueba que a veces falla es un error para corregir, no para tapar
  retries: 0,
  reporter: enCi ? [['list'], ['html', { open: 'never', outputFolder: 'informe' }]] : 'list',
  use: {
    baseURL: WEB,
    locale: 'es-AR',
    timezoneId: 'America/Argentina/Buenos_Aires',
    // El registro guarda cada paso, con la pantalla y los pedidos de ese momento. Se abre con: npx playwright show-trace archivo.zip
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'computadora', use: { ...devices['Desktop Chrome'] } },
    { name: 'celular', use: { ...devices['Pixel 7'] }, testMatch: 'compra.spec.ts' },
  ],
  // Playwright los prende antes de empezar y los apaga al terminar. Usan otros puertos que `npm run web` y `npm run api`: se pueden dejar
  // prendidos.
  webServer: [
    {
      command: 'node servidor-api.mjs',
      url: 'http://localhost:3100/api/salud',
      timeout: 60_000,
    },
    {
      // La versión de desarrollo a propósito: la publicada conecta el mapa en vivo con la API de producción (butaca-service.ts)
      command: 'npx ng serve --port 4201 --proxy-config ../recorridos/proxy.json --no-watch --no-live-reload --no-prebundle',
      cwd: '../web',
      url: WEB,
      timeout: 120_000,
    },
  ],
});
