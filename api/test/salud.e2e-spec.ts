import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { configurarApp } from '../src/configurar-app.js';

// Prueba "de punta a punta": levanta la API completa (con la base de api/.env) y le hace pedidos HTTP reales.
// Necesita Postgres andando: `npm run base` en la raíz antes de `npm run test:e2e -w api`.
describe('API (e2e)', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    process.loadEnvFile('.env');
    const modulo = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = modulo.createNestApplication();
    configurarApp(app);
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('GET /api/salud responde que la API y la base funcionan', () => {
    return request(app.getHttpServer()).get('/api/salud').expect(200).expect({ estado: 'ok', base: 'ok' });
  });

  it('una ruta que no existe responde 404 con el formato de errores', () => {
    return request(app.getHttpServer())
      .get('/api/no-existe')
      .expect(404)
      .expect({ mensaje: 'No se encontró lo que buscabas' });
  });
});
