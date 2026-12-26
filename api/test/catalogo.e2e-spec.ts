import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { Rol } from '@picture-house/compartido';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module.js';
import { ArchivosService } from '../src/archivos/archivos.service.js';
import { CuentasInicialesService } from '../src/auth/cuentas-iniciales.service.js';
import { hoyAr, momentoAr, partesAr, sumarDias } from '../src/comun/fechas-ar.js';
import { configurarApp } from '../src/configurar-app.js';
import { cargarDatos, exigirBaseLocal } from '../src/datos/cargar-datos.js';
import { LogService } from '../src/log/log.service.js';

const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
const POSTER = 'https://example.com/poster.jpg';
const dia = (n: number) => sumarDias(hoyAr(), n);

// Cloudinary falso: anota lo que le piden
const archivos = {
  subir: vi.fn(async () => ({ url: `https://example.com/${Math.random()}.jpg`, publicId: 'prueba/1' })),
  borrar: vi.fn(async () => {}),
};

describe('Catálogo (e2e)', () => {
  let app: INestApplication<App>;
  let base: DataSource;
  let admin: string; // tokens
  let ip = 0;
  let pedidos = 0;

  beforeAll(async () => {
    const modulo = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(ArchivosService)
      .useValue(archivos)
      .compile();
    app = modulo.createNestApplication();
    configurarApp(app);
    await app.init();
    base = app.get(DataSource);
  });

  beforeEach(async () => {
    vi.clearAllMocks();
    await base.query('truncate usuarios, log_actividad, peliculas, generos, salas, butacas, imagenes cascade');
    await base.query(`update configuracion set valor = 5 where clave = 'minutos_reserva'`);
    await app.get(CuentasInicialesService).onApplicationBootstrap();
    await base.query(`insert into generos (id, nombre) values (1, 'Acción'), (2, 'Drama')`);
    await base.query(`insert into imagenes (url, nombre, carpeta, base) values ('${POSTER}', 'Póster', 'peliculas', true)`);
    await base.query(`insert into butacas values ('A1', 'A', 1, 1, 'normal'), ('A2', 'A', 1, 2, 'normal'), ('A3', 'A', 1, 3, 'normal')`);
    admin = await tokenDe('admin');
  });

  afterEach(() => vi.restoreAllMocks());
  afterAll(() => app.close());

  // ---------------------------------------------------------------- ayudas

  const pedir = (metodo: 'get' | 'post' | 'put' | 'delete', ruta: string, token?: string, datos?: object) => {
    // Otra dirección cada vez: todas las pruebas juntas pasan el límite general de pedidos
    const pedido = request(app.getHttpServer())
      [metodo](`/api/${ruta}`)
      .set('cf-connecting-ip', `10.2.${pedidos >> 8}.${pedidos++ & 255}`);
    if (token) pedido.set('Authorization', `Bearer ${token}`);
    return datos ? pedido.send(datos) : pedido;
  };
  const sesion = (ruta: string, datos: object) =>
    request(app.getHttpServer()).post(`/api/auth/${ruta}`).set('cf-connecting-ip', `10.1.0.${++ip}`).send(datos);
  const tokenDe = async (rol: Rol): Promise<string> => (await sesion('acceso-rapido', { rol }).expect(200)).body.token;
  const tokenPropietario = async (): Promise<string> =>
    (await sesion('login', { email: 'dueno@example.com', password: 'clave-del-propietario' }).expect(200)).body.token;

  const datosPelicula = (cambios: object = {}) => ({
    nombre: 'Dune',
    sinopsis: 'Una familia y un desierto.',
    imagen_url: POSTER,
    duracion_minutos: 90, // con la limpieza, ocupa la sala 2 horas
    restriccion_edad: 0,
    fecha_estreno: dia(-10),
    precio_preventa: 0,
    dias_preventa: 0,
    activa: true,
    destacada: false,
    genero_ids: [1],
    ...cambios,
  });
  const crearPelicula = async (cambios: object = {}): Promise<string> =>
    (await pedir('post', 'admin/peliculas', admin, datosPelicula(cambios)).expect(201)).body.id;
  const crearSala = async (numero: number, formato = '2D'): Promise<string> =>
    (await pedir('post', 'admin/salas', admin, { numero, nombre: `Sala ${numero}`, formato, activa: true }).expect(201)).body.id;

  const datosFunciones = (pelicula_id: string, cambios: object = {}) => ({
    pelicula_id,
    formato: '2D',
    idioma: 'castellano',
    precio_base: 5000,
    con_preventa: false,
    fechas: [dia(1)],
    horas: ['20:00'],
    ...cambios,
  });
  const crearFunciones = (pelicula_id: string, cambios: object = {}) =>
    pedir('post', 'admin/funciones', admin, datosFunciones(pelicula_id, cambios));
  const datosModificar = (pelicula_id: string, cambios: object = {}) => {
    const { horas: _horas, ...datos } = datosFunciones(pelicula_id);
    return { ...datos, alcance: 'una', hora: '20:00', ...cambios };
  };
  const funcionesDe = async (pelicula_id: string) =>
    (await pedir('get', `admin/funciones?pelicula_id=${pelicula_id}`, admin).expect(200)).body as {
      id: string;
      inicio: string;
      fin_bloqueo: string;
      activa: boolean;
      precio_base: number;
      serie_id: string;
      salas: { numero: number };
    }[];
  const log = (): Promise<{ accion: string; entidad: string; descripcion: string; detalle: any; usuario_rol: string }[]> =>
    base.query('select accion, entidad, descripcion, detalle, usuario_rol from log_actividad order by created_at');

  let codigo = 0;
  const comprar = async (funcionId: string, butaca: string, datos: Record<string, unknown> = {}): Promise<string> => {
    const c = { usuario: null, estado: 'pagada', total: 5000, puntos: 0, credito: 0, vence: '5 minutes', ...datos };
    const [{ id }] = await base.query(
      `insert into compras (funcion_id, usuario_id, email, nombre, codigo, estado, expira_at, subtotal, total, puntos_usados, credito_usado, pagada_at)
       values ($1, $2, 'x@example.com', 'Comprador', $3, $4, now() + $5::interval, $6, $6, $7, $8, now()) returning id`,
      [funcionId, c.usuario, `C${++codigo}`, c.estado, c.vence, c.total, c.puntos, c.credito],
    );
    await base.query(
      `insert into compra_butacas (compra_id, funcion_id, butaca_codigo, precio, estado) values ($1, $2, $3, 5000, $4)`,
      [id, funcionId, butaca, c.estado === 'pagada' ? 'vendida' : 'reservada'],
    );
    return id;
  };
  const clienteCon = async (puntos: number, credito: number): Promise<string> => {
    const [filas] = await base.query(
      `update usuarios set puntos = $1, credito = $2 where rol = 'cliente' and tipo = 'demo' returning id`,
      [puntos, credito],
    );
    return filas[0].id;
  };

  // ---------------------------------------------------------------- permisos

  describe('permisos', () => {
    const id = '00000000-0000-4000-8000-000000000000';
    const rutas: ['get' | 'post' | 'put' | 'delete', string][] = [
      ['get', 'admin/peliculas'],
      ['get', `admin/peliculas/${id}`],
      ['get', `admin/peliculas/${id}/postergacion`],
      ['post', 'admin/peliculas'],
      ['put', `admin/peliculas/${id}`],
      ['get', 'admin/salas'],
      ['post', 'admin/salas'],
      ['put', `admin/salas/${id}`],
      ['delete', `admin/salas/${id}`],
      ['get', 'admin/funciones'],
      ['get', `admin/funciones/${id}`],
      ['get', `admin/funciones/${id}/ocupacion`],
      ['post', 'admin/funciones'],
      ['put', `admin/funciones/${id}`],
      ['post', 'admin/funciones/resumen-cancelacion'],
      ['post', `admin/funciones/${id}/cancelar`],
      ['put', 'admin/configuracion'],
      ['get', 'admin/imagenes'],
      ['post', 'admin/imagenes'],
    ];

    it.each(rutas)('%s %s: 401 sin sesión y 403 con otro rol', async (metodo, ruta) => {
      await pedir(metodo, ruta).expect(401);
      for (const rol of ['cliente', 'empleado_entradas', 'empleado_candy'] as const) {
        await pedir(metodo, ruta, await tokenDe(rol)).expect(403);
      }
    });

    it('un visitante puede leer el catálogo', async () => {
      for (const ruta of ['peliculas', 'peliculas/mas-vendidas', 'generos', 'salas', 'funciones', 'configuracion']) {
        await pedir('get', ruta).expect(200);
      }
    });
  });

  // ---------------------------------------------------------------- películas

  describe('películas', () => {
    it('crea la película con sus géneros y lo deja en el log', async () => {
      const id = await crearPelicula({ nombre: '  Dune  ', genero_ids: [2, 1] });
      const res = await pedir('get', `peliculas/${id}`).expect(200);
      expect(res.body).toMatchObject({ nombre: 'Dune', generos: [{ id: 1, nombre: 'Acción' }, { id: 2, nombre: 'Drama' }] });
      expect(await log()).toMatchObject([
        { accion: 'crear', entidad: 'pelicula', descripcion: 'Creó la película "Dune"', detalle: { datos: { generos: 'Acción, Drama' } } },
      ]);
    });

    it('al modificar, reemplaza los géneros y el log dice solo lo que cambió', async () => {
      const id = await crearPelicula();
      const res = await pedir('put', `admin/peliculas/${id}`, admin, datosPelicula({ genero_ids: [2], destacada: true })).expect(200);
      expect(res.body.generos).toEqual([{ id: 2, nombre: 'Drama' }]);
      expect((await log())[1].detalle).toEqual({
        cambios: { destacada: { antes: false, despues: true }, generos: { antes: 'Acción', despues: 'Drama' } },
      });
    });

    it('guardar sin cambiar nada no escribe en el log', async () => {
      const id = await crearPelicula();
      await pedir('put', `admin/peliculas/${id}`, admin, datosPelicula()).expect(200);
      expect(await log()).toHaveLength(1);
    });

    it('inactiva: el público no la ve, ni a sus funciones; el admin sí', async () => {
      const id = await crearPelicula();
      await crearSala(1);
      await crearFunciones(id).expect(201);
      const [funcion] = await funcionesDe(id);
      await pedir('put', `admin/peliculas/${id}`, admin, datosPelicula({ activa: false })).expect(200);

      await pedir('get', `peliculas/${id}`).expect(404);
      await pedir('get', `funciones/${funcion.id}`).expect(404);
      expect((await pedir('get', 'peliculas')).body).toEqual([]);
      expect((await pedir('get', 'funciones')).body).toEqual([]);
      await pedir('get', `admin/peliculas/${id}`, admin).expect(200);
      expect((await funcionesDe(id))[0].activa).toBe(true); // las entradas vendidas siguen valiendo
      expect((await log()).at(-1)).toMatchObject({ accion: 'desactivar', descripcion: 'Desactivó la película "Dune"' });
    });

    it.each([
      ['una imagen que no está en la galería', { imagen_url: 'https://example.com/otra.jpg' }, 'imagen_url'],
      ['un género que no existe', { genero_ids: [99] }, 'genero_ids'],
      ['preventa con días y sin precio', { dias_preventa: 5 }, 'precio_preventa'],
      ['una fecha que no existe', { fecha_estreno: '2026-02-31' }, 'fecha_estreno'],
      ['duración 0', { duracion_minutos: 0 }, 'duracion_minutos'],
      ['un campo de más', { id: 'x' }, 'id'],
    ])('no acepta %s, y no queda nada guardado', async (_, cambios, campo) => {
      const res = await pedir('post', 'admin/peliculas', admin, datosPelicula(cambios)).expect(400);
      expect(res.body.campo).toBe(campo);
      expect((await pedir('get', 'admin/peliculas', admin)).body).toEqual([]);
      expect(await log()).toEqual([]);
    });

    it('si cambia la duración, recalcula hasta cuándo ocupa la sala cada función', async () => {
      const id = await crearPelicula();
      await crearSala(1);
      await crearFunciones(id).expect(201);
      await pedir('put', `admin/peliculas/${id}`, admin, datosPelicula({ duracion_minutos: 121 })).expect(200);
      // 20:00 + 121 min + 30 de limpieza = 22:31, que se redondea a 22:35
      expect(partesAr(new Date((await funcionesDe(id))[0].fin_bloqueo)).hora).toBe('22:35');
    });

    it('si con la duración nueva dos funciones se pisan, no guarda nada', async () => {
      const id = await crearPelicula();
      await crearSala(1);
      await crearFunciones(id, { horas: ['18:00', '20:00'] }).expect(201);
      const res = await pedir('put', `admin/peliculas/${id}`, admin, datosPelicula({ duracion_minutos: 100 })).expect(409);
      expect(res.body).toMatchObject({ campo: 'duracion_minutos', mensaje: expect.stringContaining('18:00 en la sala 1') });
      expect((await pedir('get', `peliculas/${id}`)).body.duracion_minutos).toBe(90);
    });

    it('postergar el estreno cancela y compensa solo las funciones que quedan antes', async () => {
      const id = await crearPelicula();
      await crearSala(1);
      await crearFunciones(id, { fechas: [dia(1), dia(2), dia(5)] }).expect(201);
      const [primera] = await funcionesDe(id);
      const usuario = await clienteCon(0, 0);
      await comprar(primera.id, 'A1', { usuario });

      const previo = await pedir('get', `admin/peliculas/${id}/postergacion?fecha=${dia(5)}`, admin).expect(200);
      expect(previo.body).toMatchObject({ funciones: 2, compras_con_cuenta: 1, credito_total: 5000 });
      expect((await funcionesDe(id)).every((f) => f.activa)).toBe(true); // preguntar no cambia nada

      await pedir('put', `admin/peliculas/${id}`, admin, datosPelicula({ fecha_estreno: dia(5) })).expect(200);
      expect((await funcionesDe(id)).map((f) => f.activa)).toEqual([false, false, true]);
      expect(await base.query('select credito::int from usuarios where id = $1', [usuario])).toEqual([{ credito: 5000 }]);
    });

    it('las más vendidas: ordena por entradas y no cuenta las canceladas', async () => {
      await crearSala(1);
      const ids: string[] = [];
      for (const [i, nombre] of ['Una', 'Otra', 'Sin ventas'].entries()) {
        ids.push(await crearPelicula({ nombre }));
        await crearFunciones(ids[i], { fechas: [dia(i + 1)] }).expect(201);
      }
      const [una] = await funcionesDe(ids[0]);
      const [otra] = await funcionesDe(ids[1]);
      await comprar(una.id, 'A1');
      await comprar(otra.id, 'A1');
      await comprar(otra.id, 'A2');
      const nombres = async () => (await pedir('get', 'peliculas/mas-vendidas')).body.map((p: { nombre: string }) => p.nombre);
      expect(await nombres()).toEqual(['Otra', 'Una']);
      expect((await pedir('get', 'peliculas/mas-vendidas?dias=30&limite=1').expect(200)).body).toHaveLength(1);
      await pedir('get', 'peliculas/mas-vendidas?dias=muchos').expect(400);
      await pedir('post', `admin/funciones/${otra.id}/cancelar`, admin).expect(200);
      expect(await nombres()).toEqual(['Una']);
    });
  });

  // ---------------------------------------------------------------- salas

  describe('salas', () => {
    it('no repite el número', async () => {
      await crearSala(1);
      await pedir('post', 'admin/salas', admin, { numero: 1, nombre: 'Otra', formato: '2D', activa: true })
        .expect(409)
        .expect({ mensaje: 'Ya existe una sala con ese número', campo: 'numero' });
      expect(await log()).toHaveLength(1); // el intento fallido no quedó en el log
    });

    it('con funciones no se elimina ni cambia de formato; sin funciones, sí', async () => {
      const sala = await crearSala(1);
      const vacia = await crearSala(2);
      await crearFunciones(await crearPelicula()).expect(201);

      const res = await pedir('delete', `admin/salas/${sala}`, admin).expect(409);
      expect(res.body.mensaje).toContain('Desactivala');
      await pedir('put', `admin/salas/${sala}`, admin, { numero: 1, nombre: 'Sala 1', formato: '3D', activa: true }).expect(409);

      await pedir('delete', `admin/salas/${vacia}`, admin).expect(204);
      expect((await pedir('get', 'admin/salas', admin)).body).toMatchObject([{ numero: 1, funciones: 1, proximas: 1 }]);
      expect((await log()).at(-1)).toMatchObject({ accion: 'eliminar', descripcion: 'Eliminó la sala "Sala 2"' });
    });
  });

  // ---------------------------------------------------------------- funciones

  describe('crear funciones', () => {
    it('guarda la hora argentina, una serie por horario y un solo renglón en el log', async () => {
      const id = await crearPelicula();
      await crearSala(1);
      await crearFunciones(id, { fechas: [dia(2), dia(1)], horas: ['21:30', '16:00'] }).expect(201).expect({ cantidad: 4 });
      const funciones = await funcionesDe(id);
      expect(funciones.map((f) => f.inicio)).toEqual(
        [1, 2].flatMap((n) => ['16:00', '21:30'].map((h) => momentoAr(dia(n), h).toISOString())),
      );
      expect(funciones[1].inicio).toContain('T00:30:00'); // 21:30 en Argentina ya es el día siguiente en UTC
      expect(new Set(funciones.map((f) => f.serie_id)).size).toBe(2);
      expect((await log()).at(-1)).toMatchObject({ descripcion: 'Creó 4 funciones de "Dune"', detalle: { cantidad: 4 } });
    });

    it('si se superponen, usa otra sala; si no queda ninguna, no crea NADA y dice cuáles', async () => {
      const id = await crearPelicula();
      await crearSala(1);
      await crearSala(2);
      await crearSala(3, '3D'); // de otro formato: no sirve
      await crearFunciones(id).expect(201);
      await crearFunciones(id, { horas: ['21:55'] }).expect(201);
      expect((await funcionesDe(id)).map((f) => f.salas.numero)).toEqual([1, 2]);

      const res = await crearFunciones(id, { horas: ['21:00'], fechas: [dia(1), dia(2)] }).expect(409);
      expect(res.body.mensaje).toContain('No se creó ninguna función');
      expect(res.body.mensaje).toContain('21:00');
      expect(await funcionesDe(id)).toHaveLength(2); // la de pasado mañana, que sí entraba, tampoco quedó
    });

    it('una función puede empezar justo cuando se libera la sala', async () => {
      const id = await crearPelicula();
      await crearSala(1);
      await crearFunciones(id, { horas: ['20:00', '22:00'] }).expect(201);
    });

    it('dos admin piden la misma sala a la vez: entra uno solo', async () => {
      const id = await crearPelicula();
      await crearSala(1);
      const respuestas = await Promise.all(Array.from({ length: 6 }, () => crearFunciones(id)));
      expect(respuestas.map((r) => r.status).sort((a, b) => a - b)).toEqual([201, 409, 409, 409, 409, 409]);
      expect(respuestas.find((r) => r.status === 409)!.body.mensaje).toContain('No hay sala 2D libre'); // no el error de la base
      expect(await funcionesDe(id)).toHaveLength(1);
    });

    // La prueba de arriba puede pasar por suerte. Acá el cruce se fuerza: otra transacción ya tomó la sala 1 y todavía no
    // confirmó. Con el bloqueo, el pedido la espera, la ve ocupada y usa la 2. Sin él, la vería libre y chocaría con la base.
    it('si otro está ocupando la sala en ese momento, espera y elige la que quedó libre', async () => {
      const id = await crearPelicula();
      const sala = await crearSala(1);
      await crearSala(2);
      const otro = base.createQueryRunner();
      await otro.startTransaction();
      await otro.query('select id from salas order by numero for no key update');
      const pedido = crearFunciones(id).then((r) => r); // then: supertest manda el pedido recién ahí
      await new Promise((listo) => setTimeout(listo, 300));
      await otro.query(
        `insert into funciones (pelicula_id, sala_id, inicio, fin_bloqueo, idioma, precio_base) values ($1, $2, $3, $4, 'castellano', 1)`,
        [id, sala, momentoAr(dia(1), '20:00'), momentoAr(dia(1), '22:00')],
      );
      await new Promise((listo) => setTimeout(listo, 100));
      await otro.commitTransaction();
      await otro.release();

      expect((await pedido).status).toBe(201);
      expect((await funcionesDe(id)).map((f) => f.salas.numero).toSorted((a, b) => a - b)).toEqual([1, 2]);
    });

    it('la base rechaza la superposición aunque se saltee el servicio', async () => {
      const id = await crearPelicula();
      await crearSala(1);
      await crearFunciones(id).expect(201);
      const copia = base.query(
        `insert into funciones (pelicula_id, sala_id, inicio, fin_bloqueo, idioma, precio_base)
         select pelicula_id, sala_id, inicio + interval '1 hour', fin_bloqueo, idioma, precio_base from funciones`,
      );
      await expect(copia).rejects.toMatchObject({ driverError: { constraint: 'funciones_sin_solapamiento' } });
    });

    it.each([
      ['antes del estreno', { fecha_estreno: dia(2) }, {}, 400],
      ['con preventa si la película no la tiene', {}, { con_preventa: true }, 400],
      ['en el pasado', {}, { fechas: [dia(-1)] }, 400],
      ['de una película inactiva', { activa: false }, {}, 409],
      ['de un formato sin salas', {}, { formato: '5D' }, 409],
      ['con horarios que no son múltiplos de 5', {}, { horas: ['20:03'] }, 400],
    ])('no crea funciones %s', async (_, pelicula, cambios, estado) => {
      const id = await crearPelicula(pelicula);
      await crearSala(1);
      await crearFunciones(id, cambios).expect(estado);
      expect(await funcionesDe(id)).toEqual([]);
    });
  });

  describe('modificar funciones', () => {
    it('sin ventas cambia todo; con ventas, solo precio y preventa', async () => {
      const id = await crearPelicula();
      await crearSala(1);
      await crearFunciones(id).expect(201);
      const [f] = await funcionesDe(id);
      await pedir('put', `admin/funciones/${f.id}`, admin, datosModificar(id, { hora: '19:00' })).expect(200);

      await comprar(f.id, 'A1');
      const res = await pedir('put', `admin/funciones/${f.id}`, admin, datosModificar(id, { hora: '18:00' })).expect(409);
      expect(res.body.mensaje).toContain('entradas vendidas');
      await pedir('put', `admin/funciones/${f.id}`, admin, datosModificar(id, { hora: '19:00', precio_base: 7000 })).expect(200);
      expect((await funcionesDe(id))[0]).toMatchObject({ precio_base: 7000, inicio: momentoAr(dia(1), '19:00').toISOString() });
      expect((await log()).at(-1)!.detalle.funciones[0].cambios).toEqual({ precio_base: { antes: 5000, despues: 7000 } });
    });

    it('una reserva vigente bloquea el cambio; una vencida, no', async () => {
      const id = await crearPelicula();
      await crearSala(1);
      await crearFunciones(id).expect(201);
      const [f] = await funcionesDe(id);
      const compra = await comprar(f.id, 'A1', { estado: 'pendiente' });
      await pedir('put', `admin/funciones/${f.id}`, admin, datosModificar(id, { hora: '18:00' })).expect(409);
      await base.query(`update compras set expira_at = now() - interval '1 second' where id = $1`, [compra]);
      await pedir('put', `admin/funciones/${f.id}`, admin, datosModificar(id, { hora: '18:00' })).expect(200);
    });

    it('no se modifica una función que ya empezó', async () => {
      const id = await crearPelicula();
      await crearSala(1);
      await crearFunciones(id).expect(201);
      const [f] = await funcionesDe(id);
      await base.query(`update funciones set inicio = date_trunc('hour', now()) - interval '1 hour'`);
      await pedir('put', `admin/funciones/${f.id}`, admin, datosModificar(id)).expect(409);
      await pedir('post', `admin/funciones/${f.id}/cancelar`, admin).expect(409);
    });

    it('de una serie: cancela los días que se sacan (con compensación), cambia los que siguen y crea los nuevos', async () => {
      const id = await crearPelicula();
      await crearSala(1);
      await crearFunciones(id, { fechas: [dia(1), dia(2), dia(3)] }).expect(201);
      const [primera, segunda, tercera] = await funcionesDe(id);
      const usuario = await clienteCon(0, 0);
      await comprar(tercera.id, 'A1', { usuario });

      const cambios = { alcance: 'siguientes', hora: '21:00', fechas: [dia(2), dia(4)] };
      await pedir('put', `admin/funciones/${segunda.id}`, admin, datosModificar(id, cambios)).expect(200).expect({ cantidad: 2 });

      const activas = (await funcionesDe(id)).filter((f) => f.activa);
      expect(activas.map((f) => partesAr(new Date(f.inicio)))).toEqual([
        { fecha: dia(1), hora: '20:00' }, // la anterior no se toca
        { fecha: dia(2), hora: '21:00' },
        { fecha: dia(4), hora: '21:00' },
      ]);
      expect(new Set(activas.map((f) => f.serie_id))).toEqual(new Set([primera.serie_id]));
      expect(await base.query('select credito::int from usuarios where id = $1', [usuario])).toEqual([{ credito: 5000 }]);
      expect((await log()).slice(-3).map((r) => r.accion)).toEqual(['cancelar', 'modificar', 'crear']);
    });

    it.each([
      ['más tarde', '00:30', '22:30'],
      ['más temprano', '22:30', '00:30'],
    ])('una serie que pasa la medianoche se corre a un horario %s sin chocar consigo misma', async (_, antes, despues) => {
      const id = await crearPelicula({ duracion_minutos: 150 }); // ocupa 3 horas
      await crearSala(1);
      const fechas = [dia(1), dia(2), dia(3)];
      await crearFunciones(id, { fechas, horas: [antes] }).expect(201);
      const [primera] = await funcionesDe(id);
      const cambios = datosModificar(id, { alcance: 'siguientes', hora: despues, fechas });
      await pedir('put', `admin/funciones/${primera.id}`, admin, cambios).expect(200);
    });

    it('si un día no tiene sala, no se guarda ningún cambio (tampoco las cancelaciones)', async () => {
      const id = await crearPelicula();
      await crearSala(1);
      await crearFunciones(id, { fechas: [dia(1), dia(2)] }).expect(201);
      await crearFunciones(id, { fechas: [dia(3)], horas: ['18:00'] }).expect(201);
      const [primera] = await funcionesDe(id);
      const cambios = datosModificar(id, { alcance: 'siguientes', hora: '18:30', fechas: [dia(1), dia(3)] });
      await pedir('put', `admin/funciones/${primera.id}`, admin, cambios).expect(409);
      const funciones = await funcionesDe(id);
      expect(funciones.every((f) => f.activa)).toBe(true);
      expect(funciones[0].inicio).toBe(primera.inicio);
    });
  });

  // ---------------------------------------------------------------- cancelación

  describe('cancelar una función', () => {
    const preparar = async () => {
      const id = await crearPelicula();
      await crearSala(1);
      await crearFunciones(id).expect(201);
      return (await funcionesDe(id))[0].id;
    };

    it('compensa cada tipo de compra', async () => {
      const funcion = await preparar();
      const usuario = await clienteCon(10_000, 100);
      // Pagó 5.000 (1.000 con crédito) y canjeó 300 puntos: había ganado 4.000 puntos
      const conCuenta = await comprar(funcion, 'A1', { usuario, credito: 1000, puntos: 300 });
      const anonima = await comprar(funcion, 'A2', { total: 6000.5 });
      const pagando = await comprar(funcion, 'A3', { estado: 'pendiente' });

      const previo = await pedir('post', 'admin/funciones/resumen-cancelacion', admin, { ids: [funcion] }).expect(200);
      const delDueno = await pedir('post', 'admin/funciones/resumen-cancelacion', await tokenPropietario(), { ids: [funcion] });
      expect(delDueno.body.anonimas[0].email).toBe('x@example.com'); // solo el propietario ve los emails enteros
      const ocupacion = await pedir('get', `admin/funciones/${funcion}/ocupacion`, admin).expect(200);
      expect(ocupacion.body[0].compras.email).toBe('***@example.com');

      const res = await pedir('post', `admin/funciones/${funcion}/cancelar`, admin).expect(200);
      expect(res.body).toEqual(previo.body); // lo que se avisó es lo que se hizo
      expect(res.body).toMatchObject({
        funciones: 1,
        compras_con_cuenta: 1,
        credito_total: 5000,
        compras_anonimas: 1,
        total_anonimas: 6000.5,
        anonimas: [{ nombre: 'Comprador', email: '***@example.com', pelicula: 'Dune' }],
      });

      const [u] = await base.query('select puntos, credito::float from usuarios where id = $1', [usuario]);
      expect(u).toEqual({ puntos: 10_000 - 4000 + 300, credito: 5100 });
      expect(await base.query('select tipo, puntos from puntos_movimientos order by puntos')).toEqual([
        { tipo: 'ajuste', puntos: -4000 },
        { tipo: 'devolucion', puntos: 300 },
      ]);
      expect(await base.query('select monto::int, compra_id from credito_movimientos')).toEqual([{ monto: 5000, compra_id: conCuenta }]);
      const avisos = await base.query('select titulo, mensaje, usuario_id from notificaciones');
      expect(avisos).toHaveLength(1);
      expect(avisos[0].mensaje).toContain('a las 20:00'); // hora argentina
      expect(avisos[0].mensaje).toContain('$ 5.000');

      const compras = await base.query('select id, estado, cancelada_motivo as motivo from compras');
      expect(compras).toEqual(
        expect.arrayContaining([
          { id: conCuenta, estado: 'cancelada', motivo: 'cine' },
          { id: anonima, estado: 'cancelada', motivo: 'cine' },
          { id: pagando, estado: 'cancelada', motivo: null },
        ]),
      );
      expect(await base.query('select distinct estado from compra_butacas')).toEqual([{ estado: 'liberada' }]);
      expect((await log()).at(-1)).toMatchObject({ accion: 'cancelar', descripcion: 'Canceló 1 función de "Dune"' });
    });

    it('no deja los puntos en negativo si ya los había gastado', async () => {
      const funcion = await preparar();
      const usuario = await clienteCon(1200, 0);
      await comprar(funcion, 'A1', { usuario });
      await pedir('post', `admin/funciones/${funcion}/cancelar`, admin).expect(200);
      expect(await base.query('select puntos from usuarios where id = $1', [usuario])).toEqual([{ puntos: 0 }]);
    });

    it('suma bien varias compras de la misma cuenta', async () => {
      const funcion = await preparar();
      const usuario = await clienteCon(20_000, 0);
      await comprar(funcion, 'A1', { usuario });
      await comprar(funcion, 'A2', { usuario, total: 3000 });
      await pedir('post', `admin/funciones/${funcion}/cancelar`, admin).expect(200);
      expect(await base.query('select puntos, credito::int from usuarios where id = $1', [usuario])).toEqual([
        { puntos: 12_000, credito: 8000 },
      ]);
    });

    it('si dos admin cancelan a la vez, se devuelve una sola vez', async () => {
      const funcion = await preparar();
      const usuario = await clienteCon(0, 0);
      await comprar(funcion, 'A1', { usuario });
      const respuestas = await Promise.all(
        Array.from({ length: 5 }, () => pedir('post', `admin/funciones/${funcion}/cancelar`, admin)),
      );
      expect(respuestas.map((r) => r.status).sort((a, b) => a - b)).toEqual([200, 409, 409, 409, 409]);
      expect(await base.query('select credito::int from usuarios where id = $1', [usuario])).toEqual([{ credito: 5000 }]);
    });

    it('si falla el último paso (el log), se deshace todo', async () => {
      const funcion = await preparar();
      const usuario = await clienteCon(9000, 0);
      const compra = await comprar(funcion, 'A1', { usuario });
      vi.spyOn(app.get(LogService), 'registrarFunciones').mockRejectedValueOnce(new Error('falla a propósito'));
      await pedir('post', `admin/funciones/${funcion}/cancelar`, admin).expect(500);

      expect(await base.query('select puntos, credito::int from usuarios where id = $1', [usuario])).toEqual([{ puntos: 9000, credito: 0 }]);
      expect(await base.query('select estado from compras where id = $1', [compra])).toEqual([{ estado: 'pagada' }]);
      expect(await base.query('select estado from compra_butacas')).toEqual([{ estado: 'vendida' }]);
      expect(await base.query('select activa from funciones')).toEqual([{ activa: true }]);
      expect(await base.query('select * from notificaciones')).toEqual([]);
    });

    it('libera la sala: se puede programar otra en ese horario', async () => {
      const funcion = await preparar();
      await pedir('post', `admin/funciones/${funcion}/cancelar`, admin).expect(200);
      await crearFunciones(await crearPelicula({ nombre: 'Otra' })).expect(201);
    });

    it('la ocupación muestra vendidas y reservas vigentes, no las vencidas', async () => {
      const funcion = await preparar();
      await comprar(funcion, 'A1');
      await comprar(funcion, 'A2', { estado: 'pendiente' });
      await comprar(funcion, 'A3', { estado: 'pendiente', vence: '-1 minute' });
      const res = await pedir('get', `admin/funciones/${funcion}/ocupacion`, admin).expect(200);
      const butacas = res.body.map((o: { butaca_codigo: string; estado: string }) => [o.butaca_codigo, o.estado]).sort();
      expect(butacas).toEqual([['A1', 'vendida'], ['A2', 'reservada']]);
    });
  });

  // ---------------------------------------------------------------- configuración

  describe('configuración', () => {
    it('guarda, respeta los límites y es todo o nada', async () => {
      const guardar = (valores: object[]) => pedir('put', 'admin/configuracion', admin, { valores });
      await guardar([{ clave: 'minutos_reserva', valor: 10 }]).expect(200);
      expect((await log())[0]).toMatchObject({
        descripcion: 'Modificó la configuración "minutos_reserva"',
        detalle: { cambios: { valor: { antes: 5, despues: 10 } } },
      });

      const res = await guardar([{ clave: 'minutos_reserva', valor: 7 }, { clave: 'max_butacas_por_compra', valor: 21 }]).expect(400);
      expect(res.body.campo).toBe('max_butacas_por_compra');
      await guardar([{ clave: 'minutos_reserva', valor: 2.5 }]).expect(400);
      await guardar([{ clave: 'inventada', valor: 1 }]).expect(400);
      const { body } = await pedir('get', 'configuracion');
      expect(body.find((c: { clave: string }) => c.clave === 'minutos_reserva').valor).toBe(10);
    });
  });

  // ---------------------------------------------------------------- imágenes

  describe('imágenes', () => {
    const subir = (token: string, contenido: Buffer, nombre = 'poster_dune.png') =>
      pedir('post', 'admin/imagenes?carpeta=peliculas', token).attach('archivo', contenido, nombre);

    it('el propietario sube una imagen y queda en la galería y en el log', async () => {
      const { body } = await subir(await tokenPropietario(), PNG).expect(201);
      expect(body).toMatchObject({ nombre: 'poster dune', carpeta: 'peliculas' });
      const galeria = await pedir('get', 'admin/imagenes?carpeta=peliculas', admin).expect(200);
      expect(galeria.body).toHaveLength(2);
      expect((await log())[0]).toMatchObject({ entidad: 'imagen', descripcion: 'Subió la imagen "poster dune"' });
      await crearPelicula({ imagen_url: body.url });
    });

    it('un admin que no es el propietario no puede subir', async () => {
      const res = await subir(admin, PNG).expect(403);
      expect(res.body.mensaje).toContain('propietario');
      expect(archivos.subir).not.toHaveBeenCalled();
    });

    it('rechaza lo que no es una imagen, aunque se llame .png, y lo que pesa de más', async () => {
      const dueno = await tokenPropietario();
      await subir(dueno, Buffer.from('<svg onload="alert(1)">')).expect(400);
      await subir(dueno, Buffer.concat([PNG, Buffer.alloc(2 * 1024 * 1024)])).expect(413);
      await pedir('post', 'admin/imagenes?carpeta=peliculas', dueno).expect(400);
      expect(archivos.subir).not.toHaveBeenCalled();
    });

    it('si falla la base después de subir, borra la imagen de Cloudinary', async () => {
      const dueno = await tokenPropietario();
      vi.spyOn(app.get(LogService), 'registrar').mockRejectedValueOnce(new Error('falla a propósito'));
      await subir(dueno, PNG).expect(500);
      expect(archivos.borrar).toHaveBeenCalledWith('prueba/1');
      expect(await base.query('select count(*)::int as n from imagenes')).toEqual([{ n: 1 }]);
    });

    it('el propietario elimina una que nadie usa: se va de la base y de Cloudinary, y queda en el log', async () => {
      const dueno = await tokenPropietario();
      const { id } = (await subir(dueno, PNG).expect(201)).body;
      await pedir('delete', `admin/imagenes/${id}`, admin).expect(403);
      expect(archivos.borrar).not.toHaveBeenCalled();

      await pedir('delete', `admin/imagenes/${id}`, dueno).expect(204);
      expect(archivos.borrar).toHaveBeenCalledWith('prueba/1');
      expect((await pedir('get', 'admin/imagenes?carpeta=peliculas', admin)).body).toHaveLength(1);
      expect((await log()).at(-1)).toMatchObject({ accion: 'eliminar', descripcion: 'Eliminó la imagen "poster dune"' });
      await pedir('delete', `admin/imagenes/${id}`, dueno).expect(404);
    });

    it('no elimina una en uso, ni aunque la película esté inactiva, ni una original del proyecto', async () => {
      const dueno = await tokenPropietario();
      const { id, url } = (await subir(dueno, PNG).expect(201)).body;
      await crearPelicula({ imagen_url: url, activa: false });
      const res = await pedir('delete', `admin/imagenes/${id}`, dueno).expect(409);
      expect(res.body.mensaje).toContain('la película "Dune"');

      const [{ id: original }] = await base.query('select id from imagenes where base');
      await pedir('delete', `admin/imagenes/${original}`, dueno).expect(409);
      expect(archivos.borrar).not.toHaveBeenCalled();
    });

    it('si se elimina justo cuando alguien la elige, nunca queda una película sin su imagen', async () => {
      const dueno = await tokenPropietario();
      for (let i = 0; i < 5; i++) {
        const { id, url } = (await subir(dueno, PNG).expect(201)).body;
        const [guardar, borrar] = await Promise.all([
          pedir('post', 'admin/peliculas', admin, datosPelicula({ imagen_url: url })),
          pedir('delete', `admin/imagenes/${id}`, dueno),
        ]);
        expect([[201, 409], [400, 204]]).toContainEqual([guardar.status, borrar.status]);
      }
    });
  });

  // ---------------------------------------------------------------- datos de prueba

  describe('datos de prueba', () => {
    it('se cargan, y cargarlos dos veces deja lo mismo', async () => {
      const una = await cargarDatos(base);
      const otra = await cargarDatos(base);
      expect(otra).toMatchObject({ peliculas: 24, funciones: una.funciones, compras: una.compras });
      expect(await base.query('select count(*)::int as n from butacas')).toEqual([{ n: 518 }]);
      expect((await pedir('get', 'peliculas/mas-vendidas')).body).toHaveLength(3);
      const res = await pedir('post', `admin/funciones/${otra.funcionConVentas}/cancelar`, admin).expect(200);
      expect(res.body).toMatchObject({ compras_con_cuenta: 2, compras_anonimas: 1 });
    });

    it('no toca una base que no sea local', () => {
      expect(() => exigirBaseLocal('postgres://u:c@ep-x.neon.tech/db')).toThrow(/neon\.tech/);
    });
  });
});
