import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { EstadoDemo } from '@picture-house/compartido';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module.js';
import { hoyAr } from '../src/comun/fechas-ar.js';
import { configurarApp } from '../src/configurar-app.js';
import { DemoService } from '../src/demo/demo.service.js';
import { diaDemo } from '../src/demo/proximo-reinicio.js';

// vi.hoisted corre antes que los import: AppModule lee las variables apenas se importa
vi.hoisted(() => {
  process.env.MODO_DEMO = 'si';
});

const HORA = 3_600_000;

describe('Demo pública (e2e)', () => {
  let app: INestApplication<App>;
  let base: DataSource;
  let demo: DemoService;
  let ip = 0;

  const levantar = async () => {
    const modulo = await Test.createTestingModule({ imports: [AppModule] }).compile();
    const nueva = modulo.createNestApplication<INestApplication<App>>();
    configurarApp(nueva);
    await nueva.init();
    return nueva;
  };

  beforeAll(async () => {
    app = await levantar();
    base = app.get(DataSource);
    demo = app.get(DemoService);
  });

  beforeEach(() => demo.reiniciarAhora());
  afterEach(() => vi.restoreAllMocks());
  afterAll(async () => {
    await base.query('delete from demo_estado');
    await app.close();
  });

  const pedir = (metodo: 'get' | 'post' | 'put', ruta: string, token?: string, datos?: object) => {
    const pedido = request(app.getHttpServer())
      [metodo](`/api/${ruta}`)
      .set('cf-connecting-ip', `10.9.${ip >> 8}.${ip++ & 255}`);
    if (token) pedido.set('Authorization', `Bearer ${token}`);
    return datos ? pedido.send(datos) : pedido;
  };
  const entrar = async (rol: string): Promise<string> =>
    (await pedir('post', 'auth/acceso-rapido', undefined, { rol }).expect(200)).body.token;
  const propietario = async (): Promise<string> =>
    (
      await pedir('post', 'auth/login', undefined, {
        email: 'dueno@example.com',
        password: 'clave-del-propietario',
      }).expect(200)
    ).body.token;
  const estado = async (): Promise<EstadoDemo> => (await pedir('get', 'demo').expect(200)).body;
  const registrar = () =>
    pedir('post', 'auth/registro', undefined, {
      nombre: 'Vera',
      apellido: 'Visitante',
      fecha_nacimiento: '1990-01-01',
      email: 'vera@example.com',
      password: 'una clave larga',
    }).expect(201);
  const cuantas = async (tabla: string): Promise<number> =>
    (await base.query(`select count(*)::int as n from ${tabla}`))[0].n;

  it('al arrancar con la base vacía, carga la versión original', async () => {
    expect(await cuantas('peliculas')).toBe(24);
    expect(await estado()).toMatchObject({ activa: true, acceso_rapido: true });
  });

  it('vuelve todo a la versión original: catálogo, reglas, cuentas, puntos y log', async () => {
    const admin = await entrar('admin');
    await pedir('put', 'admin/configuracion', admin, {
      valores: [{ clave: 'minutos_reserva', valor: 30 }],
    }).expect(200);
    await registrar();
    await base.query(`update peliculas set nombre = 'Pisada'`);
    await base.query(`update usuarios set puntos = 1 where tipo = 'demo'`);

    await demo.reiniciarAhora();

    expect(await base.query(`select 1 from peliculas where nombre = 'Pisada'`)).toEqual([]);
    expect(
      await base.query(`select valor::int from configuracion where clave = 'minutos_reserva'`),
    ).toEqual([{ valor: 5 }]);
    expect(
      await base.query('select tipo, count(*)::int as n from usuarios group by tipo order by tipo'),
    ).toEqual([
      { tipo: 'demo', n: 4 },
      { tipo: 'propietario', n: 1 },
    ]);
    expect(
      await base.query(`select puntos from usuarios where tipo = 'demo' and rol = 'cliente'`),
    ).toEqual([{ puntos: 24_500 }]);
    expect(await cuantas('log_actividad')).toBe(0);
    await pedir('get', 'usuarios/yo', admin).expect(200); // la sesión de la cuenta demo sigue
  });

  it('a quien se había registrado se le cierra la sesión', async () => {
    const { token } = (await registrar()).body;
    await demo.reiniciarAhora();
    await pedir('get', 'usuarios/yo', token).expect(401);
  });

  it('las imágenes que subió el propietario quedan', async () => {
    await base.query(
      `insert into imagenes (url, public_id, nombre, carpeta) values ('https://x/mia.jpg', 'mia', 'Mía', 'peliculas')`,
    );
    const antes = await cuantas('imagenes');
    await demo.reiniciarAhora();
    expect(await cuantas('imagenes')).toBe(antes);
    await base.query(`delete from imagenes where public_id = 'mia'`);
  });

  it('las 4 horas corren desde el primer cambio, y mirar o entrar no cuenta', async () => {
    const { proximo_reinicio: sinCambios } = await estado();
    const admin = await entrar('admin');
    await pedir('get', 'admin/log/usuarios', admin).expect(200);
    await pedir('put', 'admin/configuracion', admin, {
      valores: [{ clave: 'inventada', valor: 1 }],
    }).expect(400);
    expect((await estado()).proximo_reinicio).toBe(sinCambios);

    const guardar = (valor: number) =>
      pedir('put', 'admin/configuracion', admin, {
        valores: [{ clave: 'minutos_reserva', valor }],
      });
    await guardar(10).expect(200);
    const [{ primer_cambio_at: primero }] = await base.query(
      'select primer_cambio_at from demo_estado',
    );
    expect(Math.abs(Date.now() - primero.getTime())).toBeLessThan(5000);
    const { proximo_reinicio } = await estado();
    await guardar(12).expect(200);
    expect((await estado()).proximo_reinicio).toBe(proximo_reinicio); // el segundo no lo estira
  });

  it('se reinicia solo cuando toca, y no antes', async () => {
    await base.query(`update peliculas set nombre = 'Pisada'`);
    await pedir('put', 'admin/configuracion', await entrar('admin'), {
      valores: [{ clave: 'minutos_reserva', valor: 10 }],
    }).expect(200);
    const toca = new Date((await estado()).proximo_reinicio!).getTime();
    const pisadas = async () =>
      (await base.query(`select 1 from peliculas where nombre = 'Pisada'`)).length;

    await demo.revisar(new Date(toca - 60_000));
    expect(await pisadas()).toBe(24);
    await demo.revisar(new Date(toca));
    expect(await pisadas()).toBe(0);
  });

  it('después de varios días dormida, arranca con las fechas al día', async () => {
    await base.query(`update demo_estado set dia_datos = dia_datos - 5`);
    await base.query(
      `update funciones set inicio = inicio - interval '5 days', fin_bloqueo = fin_bloqueo - interval '5 days'`,
    );
    const otra = await levantar(); // como cuando Render la despierta
    try {
      expect(await base.query('select dia_datos::text as dia from demo_estado')).toEqual([
        { dia: diaDemo(new Date()) },
      ]);
      const [{ ultima }] = await base.query(
        `select max((inicio at time zone 'America/Argentina/Buenos_Aires')::date)::text as ultima from funciones`,
      );
      expect(ultima > hoyAr()).toBe(true);
    } finally {
      await otra.close();
    }
  });

  it('con dos servidores a la vez, reinicia uno solo', async () => {
    const otra = await levantar(); // tiene en memoria el mismo estado
    try {
      const manana = new Date(Date.now() + 30 * HORA);
      await Promise.all([demo.revisar(manana), otra.get(DemoService).revisar(manana)]);
      expect(demo.verEstado()).toEqual(otra.get(DemoService).verEstado());
    } finally {
      await otra.close();
    }
  });

  it('si falla por la mitad, queda todo como estaba', async () => {
    await base.query(`update peliculas set nombre = 'Pisada' where nombre = 'Digger'`);
    // Un estado imposible (la fila de estado se guarda al final) hace fallar el último paso
    await base.query(
      'alter table demo_estado add constraint falla check (primer_cambio_at is not null) not valid',
    );
    try {
      await expect(demo.reiniciarAhora()).rejects.toThrow();
    } finally {
      await base.query('alter table demo_estado drop constraint falla');
    }
    expect(await base.query(`select 1 from peliculas where nombre = 'Pisada'`)).toHaveLength(1);
  });

  it('solo el propietario puede pedir el reinicio', async () => {
    await pedir('post', 'admin/demo/reiniciar', await entrar('admin')).expect(403);
    const antes = (await estado()).reiniciada_at!;
    const { body } = await pedir('post', 'admin/demo/reiniciar', await propietario()).expect(200);
    expect(body.reiniciada_at > antes).toBe(true);
  });

  it('todas las respuestas, también los errores, dicen en qué versión está la demo', async () => {
    const version = async (ruta: string) => (await pedir('get', ruta)).headers['x-demo'];
    const antes = await version('peliculas');
    expect(antes).toMatch(/^\d+-\d+$/);
    expect(await version('usuarios/yo')).toBe(antes); // 401
    expect(await version('no-existe')).toBe(antes); // 404
    await demo.reiniciarAhora();
    expect(await version('peliculas')).not.toBe(antes);
  });
});
