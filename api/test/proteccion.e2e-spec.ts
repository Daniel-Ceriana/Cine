import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module.js';
import { CuentasInicialesService } from '../src/auth/cuentas-iniciales.service.js';
import { PEDIDOS_POR_MINUTO } from '../src/auth/guards/limite-general.guard.js';
import { configurarApp } from '../src/configurar-app.js';
import { ModeracionService } from '../src/moderacion/moderacion.service.js';

// Lo que cuida a la demo de quien la visita: textos y cantidad de pedidos. Los emails tapados están en cuentas y catálogo
describe('Protección de la demo (e2e)', () => {
  let app: INestApplication<App>;
  let base: DataSource;
  let ip = 0;
  const rechazados = vi.fn(async (textos: string[]) => textos.map((t) => t.includes('odio')));

  beforeAll(async () => {
    const modulo = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(ModeracionService)
      .useValue({ rechazados })
      .compile();
    app = modulo.createNestApplication();
    configurarApp(app);
    await app.init();
    base = app.get(DataSource);
  });

  beforeEach(async () => {
    rechazados.mockClear();
    await base.query('truncate usuarios, log_actividad, peliculas, salas cascade');
    await app.get(CuentasInicialesService).onApplicationBootstrap();
  });

  afterAll(() => app.close());

  const pedir = (metodo: 'get' | 'post', ruta: string, token?: string, datos?: object, desde = `10.7.0.${++ip}`) => {
    const pedido = request(app.getHttpServer())[metodo](`/api/${ruta}`).set('cf-connecting-ip', desde);
    if (token) pedido.set('Authorization', `Bearer ${token}`);
    return datos ? pedido.send(datos) : pedido;
  };
  const entrar = async (rol: string): Promise<string> => (await pedir('post', 'auth/acceso-rapido', undefined, { rol })).body.token;
  const sala = (nombre: string) => ({ numero: 1, nombre, formato: '2D', activa: true });

  describe('textos', () => {
    it('rechaza una palabra de la lista sin preguntarle a OpenAI', async () => {
      const res = await pedir('post', 'admin/salas', await entrar('admin'), sala('Sala de mierda')).expect(400);
      expect(res.body).toMatchObject({ campo: 'nombre', mensaje: expect.stringContaining('no se pueden publicar') });
      expect(rechazados).not.toHaveBeenCalled();
    });

    it('rechaza lo que marca OpenAI, y no guarda nada', async () => {
      const res = await pedir('post', 'admin/salas', await entrar('admin'), sala('Sala del odio')).expect(400);
      expect(res.body.campo).toBe('nombre');
      expect(await base.query('select 1 from salas')).toEqual([]);
    });

    it('un texto común se guarda', async () => {
      await pedir('post', 'admin/salas', await entrar('admin'), sala('Sala azul')).expect(201);
      expect(rechazados).toHaveBeenCalledWith(['Sala azul']);
    });

    it('a quien no tiene permiso no se le revisa nada', async () => {
      await pedir('post', 'admin/salas', await entrar('cliente'), sala('Sala azul')).expect(403);
      expect(rechazados).not.toHaveBeenCalled();
    });

    it('los nombres de personas pasan por la lista y nunca van a OpenAI', async () => {
      const datos = { nombre: 'Ana', apellido: 'Odio', fecha_nacimiento: '1990-01-01', email: 'ana@example.com', password: 'una clave larga' };
      const res = await pedir('post', 'auth/registro', undefined, { ...datos, nombre: 'Puto' }).expect(400);
      expect(res.body.campo).toBe('nombre');
      await pedir('post', 'auth/registro', undefined, datos).expect(201);
      expect(rechazados).not.toHaveBeenCalled();
    });
  });

  it('por Vercel cuenta a cada visitante, y sin la clave no se puede inventar la IP', async () => {
    const vercel = '76.76.21.21';
    const visitar = (visitante: string, clave: string) =>
      pedir('get', 'demo', undefined, undefined, vercel).set('x-forwarded-for', `${visitante}, ${vercel}`).set('x-clave-proxy', clave);
    const clave = process.env.CLAVE_PROXY!;

    for (let i = 0; i < PEDIDOS_POR_MINUTO; i++) await visitar('190.0.0.1', clave).expect(200);
    await visitar('190.0.0.1', clave).expect(429);
    await visitar('190.0.0.2', clave).expect(200);

    for (let i = 0; i < PEDIDOS_POR_MINUTO; i++) await visitar(`6.6.${i >> 8}.${i & 255}`, 'inventada').expect(200);
    await visitar('6.6.6.6', 'inventada').expect(429);
  });

  it('manda los encabezados de seguridad y no cuenta con qué está hecha', async () => {
    const { headers } = await pedir('get', 'demo').expect(200);
    expect(headers).toMatchObject({ 'x-content-type-options': 'nosniff', 'content-security-policy': expect.any(String) });
    expect(headers).not.toHaveProperty('x-powered-by');
    expect(headers).not.toHaveProperty('access-control-allow-origin');
  });

  it('límite general: cuenta todas las rutas juntas, y a cada persona por separado', async () => {
    const mia = '10.8.0.1';
    const rutas = ['demo', 'salas', 'generos'];
    for (let i = 0; i < PEDIDOS_POR_MINUTO; i++) {
      expect((await pedir('get', rutas[i % rutas.length], undefined, undefined, mia)).status).toBe(200);
    }
    const res = await pedir('get', 'candy', undefined, undefined, mia).expect(429);
    expect(res.body.mensaje).toContain('demasiados pedidos');
    await pedir('get', 'candy', undefined, undefined, '10.8.0.2').expect(200);
  });
});
