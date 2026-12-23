import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    globals: true,
    root: './',
    include: ['**/*.e2e-spec.ts'],
    setupFiles: ['./test/preparar-base.ts'], // corre antes de cada archivo de pruebas
    fileParallelism: false, // de a un archivo: todos usan la misma base
  },
});
