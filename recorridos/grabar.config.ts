import { defineConfig } from '@playwright/test';
import recorridos from './playwright.config';

// Graba los GIFs del README: npm run gifs. No son pruebas y no corren en el CI. Usa los mismos servidores que los recorridos.
export default defineConfig({
  ...recorridos,
  testDir: './grabaciones',
  timeout: 180_000, // va con pausas, para que se llegue a ver
  projects: [{ name: 'gifs' }],
});
