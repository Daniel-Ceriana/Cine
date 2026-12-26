import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { Rol } from '@picture-house/compartido';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module.js';
import { CuentasInicialesService } from '../src/auth/cuentas-iniciales.service.js';
import { hoyAr, sumarDias } from '../src/comun/fechas-ar.js';
import { configurarApp } from '../src/configurar-app.js';
import { cargarDatos } from '../src/datos/cargar-datos.js';

const NADIE = '00000000-0000-4000-8000-000000000000';
type Metodo = 'get' | 'post' | 'put' | 'delete';

describe('Validación, reseñas y avisos (e2e)', () => {
  let app: INestApplication<App>;
  let base: DataSource;
  let sala: string;
  let pelicula: string; // Dune, estrenada
  const tokens = {} as Record<Rol, string>;
  let ip = 0;
  let codigos = 0;

  beforeAll(async () => {
    const modulo = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = modulo.createNestApplication();
    configurarApp(app);
    await app.listen(0); // para los pedidos a la vez
    base = app.get(DataSource);
  });

  beforeEach(async () => {
    await base.query('truncate usuarios, log_actividad, peliculas, generos, salas, butacas, imagenes, cupones, recompensas cascade');
    await base.query(`insert into butacas values ('A1', 'A', 1, 1, 'normal'), ('A2', 'A', 1, 2, 'normal'), ('V1', 'V', 2, 1, 'vip')`);
    await app.get(CuentasInicialesService).onApplicationBootstrap();
    for (const rol of ['admin', 'cliente', 'empleado_entradas', 'empleado_candy'] as const) {
      tokens[rol] = (await pedir('post', 'auth/acceso-rapido', undefined, { rol }).expect(200)).body.token;
    }
    [{ id: sala }] = await base.query(`insert into salas (numero, nombre, formato) values (1, 'Sala 1', '2D') returning id`);
    pelicula = await crearPelicula('Dune', -10);
  });

  afterAll(() => app.close());

  // ---------------------------------------------------------------- ayudas

  const pedir = (metodo: Metodo, ruta: string, token?: string, datos?: object) => {
    const pedido = request(app.getHttpServer())
      [metodo](`/api/${ruta}`)
      .set('cf-connecting-ip', `10.4.${ip >> 8}.${ip++ & 255}`);
    if (token) pedido.set('Authorization', `Bearer ${token}`);
    return datos ? pedido.send(datos) : pedido;
  };
  const crearPelicula = async (nombre: string, estreno: number, preventa = 0): Promise<string> =>
    (
      await base.query(
        `insert into peliculas (nombre, sinopsis, imagen_url, duracion_minutos, restriccion_edad, fecha_estreno, precio_preventa,
           dias_preventa) values ($1, 'Sinopsis', '/p.jpg', 90, 0, $2, $3, $4) returning id`,
        [nombre, sumarDias(hoyAr(), estreno), preventa ? 3000 : 0, preventa],
      )
    )[0].id;
  const crearFuncion = async (peliculaId: string, enMinutos: number, preventa = false): Promise<string> =>
    (
      await base.query(
        `insert into funciones (pelicula_id, sala_id, inicio, fin_bloqueo, idioma, precio_base, con_preventa)
         select $1, $2, ahora + make_interval(mins => $3), ahora + make_interval(mins => $3 + 90), 'castellano', 5000, $4
           from date_bin('5 minutes', now(), '2000-01-01') as ahora
         returning id`,
        [peliculaId, sala, enMinutos, preventa],
      )
    )[0].id;
  const idDe = async (token: string): Promise<string> => (await pedir('get', 'usuarios/yo', token)).body.id;
  // Una compra ya pagada, directo en la base: cómo se paga ya lo prueba compra.e2e-spec.ts
  const crearCompra = async (funcion: string, { candy = false, usuario = null as string | null, butaca = 'V1' } = {}) => {
    const codigo = `AAAA-${2222 + codigos++}`;
    const [{ id }] = await base.query(
      `insert into compras (funcion_id, usuario_id, codigo, nombre, email, subtotal, total, estado, pagada_at, expira_at, tiene_candy)
       values ($1, $2, $3, 'Vera Visitante', 'vera@example.com', 5000, 5000, 'pagada', now(), now(), $4) returning id`,
      [funcion, usuario, codigo, candy],
    );
    await base.query(
      `insert into compra_butacas (compra_id, funcion_id, butaca_codigo, precio, estado) values ($1, $2, $3, 5000, 'vendida')`,
      [id, funcion, butaca],
    );
    if (candy) {
      await base.query(
        `insert into compra_items (compra_id, nombre, cantidad, precio_unitario, puntos_unitarios)
         values ($1, 'Gaseosa', 2, 3000, 0), ($1, 'Gaseosa', 1, 0, 3000)`,
        [id],
      );
    }
    return { id, codigo };
  };

  // ---------------------------------------------------------------- validación

  describe('validación', () => {
    it('el mismo código sirve una vez en la puerta y una vez en el candy, sin que uno gaste el otro', async () => {
      const { codigo } = await crearCompra(await crearFuncion(pelicula, 30), { candy: true });
      const [puerta, candy] = [`validacion/entrada/${codigo}`, `validacion/candy/${codigo}`];

      await pedir('post', candy, tokens.empleado_candy).expect(200);
      expect((await pedir('get', candy, tokens.empleado_candy)).body.puede_validar).toBe(false);
      expect((await pedir('get', puerta, tokens.empleado_entradas)).body).toMatchObject({ puede_validar: true, motivo: null });
      await pedir('post', puerta, tokens.empleado_entradas).expect(200);

      expect((await pedir('post', candy, tokens.empleado_candy).expect(409)).body.mensaje).toContain('El candy ya fue entregado el');
      expect((await pedir('post', puerta, tokens.empleado_entradas).expect(409)).body.mensaje).toMatch(
        /^Esta entrada ya fue validada el .+ \(.+\)$/,
      );
      expect(await base.query('select accion, usuario_rol from log_actividad order by accion')).toEqual([
        { accion: 'entregar_candy', usuario_rol: 'empleado_candy' },
        { accion: 'validar_entrada', usuario_rol: 'empleado_entradas' },
      ]);
    });

    it('al revés también: primero la puerta y después el candy', async () => {
      const { codigo } = await crearCompra(await crearFuncion(pelicula, 30), { candy: true });
      await pedir('post', `validacion/entrada/${codigo}`, tokens.admin).expect(200);
      await pedir('post', `validacion/candy/${codigo}`, tokens.admin).expect(200);
    });

    it('si confirman varios a la vez, entra uno solo', async () => {
      const { codigo } = await crearCompra(await crearFuncion(pelicula, 30));
      const respuestas = await Promise.all(
        [1, 2, 3, 4].map(() => pedir('post', `validacion/entrada/${codigo}`, tokens.empleado_entradas)),
      );
      expect(respuestas.map((r) => r.status).filter((s) => s === 200)).toHaveLength(1);
      const perdieron = respuestas.filter((r) => r.status === 409);
      expect(perdieron).toHaveLength(3);
      for (const r of perdieron) expect(r.body.mensaje).toContain('ya fue validada');
      expect((await base.query('select count(*)::int as n from log_actividad'))[0].n).toBe(1);
    });

    it('muestra lo que hay que controlar y entregar, y acepta el código como se escriba', async () => {
      const { codigo } = await crearCompra(await crearFuncion(pelicula, 30), { candy: true });
      const escrito = encodeURIComponent(codigo.toLowerCase().replace('-', ' '));
      expect((await pedir('get', `validacion/candy/${escrito}`, tokens.empleado_candy).expect(200)).body.compra).toMatchObject({
        codigo,
        comprador: 'Vera Visitante',
        pelicula: 'Dune',
        sala_numero: 1,
        butacas: [{ codigo: 'V1', tipo: 'vip' }],
        productos: [{ nombre: 'Gaseosa', cantidad: 3 }],
      });
    });

    it('cada puesto valida solo lo suyo', async () => {
      const { codigo } = await crearCompra(await crearFuncion(pelicula, 30), { candy: true });
      for (const metodo of ['get', 'post'] as const) {
        await pedir(metodo, `validacion/entrada/${codigo}`, tokens.empleado_candy).expect(403);
        await pedir(metodo, `validacion/candy/${codigo}`, tokens.empleado_entradas).expect(403);
        await pedir(metodo, `validacion/entrada/${codigo}`, tokens.cliente).expect(403);
        await pedir(metodo, `validacion/entrada/${codigo}`).expect(401);
      }
    });

    it('un código que no sirve no se puede usar, y dice por qué', async () => {
      const ver = async (codigo: string) => (await pedir('get', `validacion/entrada/${codigo}`, tokens.admin).expect(200)).body;
      expect(await ver('ABC')).toMatchObject({ compra: null, motivo: expect.stringContaining('8 caracteres') });
      expect(await ver('ZZZZ-ZZZZ')).toMatchObject({ compra: null, motivo: 'No existe ninguna compra con ese código' });
      await pedir('post', 'validacion/entrada/ZZZZ-ZZZZ', tokens.admin).expect(404);

      const temprano = await crearCompra(await crearFuncion(pelicula, 200));
      expect((await pedir('post', `validacion/entrada/${temprano.codigo}`, tokens.admin).expect(409)).body.mensaje).toContain('pronto');
      const sinCandy = await crearCompra(await crearFuncion(pelicula, 30));
      await pedir('post', `validacion/candy/${sinCandy.codigo}`, tokens.admin).expect(409);
      expect(await base.query('select 1 from compras where entrada_validada_at is not null or candy_entregado_at is not null')).toEqual([]);
    });
  });

  // ---------------------------------------------------------------- reseñas

  describe('reseñas', () => {
    const publicar = (token: string, estrellas: number, comentario?: string) =>
      pedir('put', `peliculas/${pelicula}/mi-resenia`, token, { estrellas, comentario });

    it('solo reseña quien vio la película', async () => {
      const usuario = await idDe(tokens.cliente);
      await publicar(tokens.cliente, 5).expect(403);
      const { id } = await crearCompra(await crearFuncion(pelicula, 60), { usuario });
      await publicar(tokens.cliente, 5).expect(403); // la función todavía no empezó
      await base.query(`update funciones set inicio = inicio - interval '2 hours', fin_bloqueo = fin_bloqueo - interval '2 hours'`);
      await publicar(tokens.cliente, 5).expect(204);
      await base.query(`update compras set estado = 'cancelada' where id = $1`, [id]);
      await publicar(tokens.cliente, 1).expect(403);
      await pedir('put', `peliculas/${pelicula}/mi-resenia`, undefined, { estrellas: 5 }).expect(401);
    });

    it('hay una por persona: volver a publicar la modifica, y el promedio se ve sin cuenta', async () => {
      const funcion = await crearFuncion(pelicula, -30);
      await crearCompra(funcion, { usuario: await idDe(tokens.cliente), butaca: 'A1' });
      await crearCompra(funcion, { usuario: await idDe(tokens.admin), butaca: 'A2' });
      await Promise.all([publicar(tokens.cliente, 2, 'Meh'), publicar(tokens.cliente, 2, 'Meh')]);
      await publicar(tokens.cliente, 4, '  Mejor la segunda vez  ').expect(204);
      await publicar(tokens.admin, 5).expect(204);

      const { body } = await pedir('get', `peliculas/${pelicula}/resenias`).expect(200);
      expect(body).toMatchObject({ promedio: 4.5, cantidad: 2, puede_resenar: false, mia: null });
      expect(body.otras).toHaveLength(2);
      expect(JSON.stringify(body)).not.toContain(await idDe(tokens.cliente)); // no dice de qué cuenta es
      for (const r of body.otras) expect(r.autor).toMatch(/^\S.* \S\.$/); // 'Ana P.'

      const mio = (await pedir('get', `peliculas/${pelicula}/resenias`, tokens.cliente).expect(200)).body;
      expect(mio).toMatchObject({ puede_resenar: true, mia: { estrellas: 4, comentario: 'Mejor la segunda vez' } });
      expect(mio.otras).toHaveLength(1);
      expect((await pedir('get', 'puntuaciones').expect(200)).body).toEqual([{ pelicula_id: pelicula, promedio: 4.5, cantidad: 2 }]);
    });

    it('"mis películas" junta las vistas con mi reseña, y eliminar borra solo la mía', async () => {
      const funcion = await crearFuncion(pelicula, -30);
      await crearCompra(funcion, { usuario: await idDe(tokens.cliente) });
      await base.query(`insert into resenias (pelicula_id, usuario_id, estrellas) values ($1, $2, 1)`, [pelicula, await idDe(tokens.admin)]);
      const vistas = async () => (await pedir('get', 'usuarios/yo/peliculas', tokens.cliente).expect(200)).body;
      expect(await vistas()).toMatchObject([{ pelicula_id: pelicula, nombre: 'Dune', estrellas: null }]);
      await publicar(tokens.cliente, 3).expect(204);
      expect(await vistas()).toMatchObject([{ estrellas: 3, comentario: null }]);
      await pedir('delete', `peliculas/${pelicula}/mi-resenia`, tokens.cliente).expect(204);
      expect(await vistas()).toMatchObject([{ estrellas: null }]);
      expect(await base.query('select estrellas from resenias')).toEqual([{ estrellas: 1 }]);
      expect((await pedir('get', 'usuarios/yo/peliculas', tokens.admin)).body).toEqual([]);
    });

    it('controla las estrellas y el largo del comentario', async () => {
      for (const estrellas of [0, 6, 3.5]) await publicar(tokens.cliente, estrellas).expect(400);
      await publicar(tokens.cliente, 3, 'x'.repeat(301)).expect(400);
    });
  });

  // ---------------------------------------------------------------- alertas y notificaciones

  describe('alertas y notificaciones', () => {
    const mias = async (token = tokens.cliente) => (await pedir('get', 'usuarios/yo/notificaciones', token).expect(200)).body;
    const revisar = (token = tokens.cliente) => pedir('post', 'usuarios/yo/alertas/revisar', token);

    it('avisa una sola vez, cuando abre la preventa', async () => {
      const proxima = await crearPelicula('Dune 2', 10);
      await crearFuncion(proxima, 11 * 1440, true);
      await pedir('put', `usuarios/yo/alertas/${proxima}`, tokens.cliente).expect(204);
      await pedir('put', `usuarios/yo/alertas/${proxima}`, tokens.cliente).expect(204); // pedirlo dos veces no molesta
      expect((await pedir('get', 'usuarios/yo/alertas', tokens.cliente)).body).toEqual([proxima]);
      expect((await pedir('get', 'usuarios/yo/alertas', tokens.admin)).body).toEqual([]);

      await revisar().expect(204);
      expect(await mias()).toEqual([]); // todavía no abrió
      await base.query('update peliculas set dias_preventa = 10, precio_preventa = 3000 where id = $1', [proxima]);
      await Promise.all([revisar(), revisar(), revisar(tokens.admin)]);
      expect(await mias()).toMatchObject([{ tipo: 'estreno', pelicula_id: proxima, leida: false }]);
      expect(await mias(tokens.admin)).toEqual([]);
      expect((await pedir('get', 'usuarios/yo/alertas', tokens.cliente)).body).toEqual([]);
    });

    it('no se puede pedir de una película que ya está a la venta o que no existe, y se puede quitar', async () => {
      const enPreventa = await crearPelicula('Dune 2', 3, 5);
      await crearFuncion(enPreventa, 4 * 1440, true);
      await pedir('put', `usuarios/yo/alertas/${pelicula}`, tokens.cliente).expect(409);
      await pedir('put', `usuarios/yo/alertas/${enPreventa}`, tokens.cliente).expect(409);
      await pedir('put', `usuarios/yo/alertas/${NADIE}`, tokens.cliente).expect(404);

      const proxima = await crearPelicula('Dune 3', 30);
      await pedir('put', `usuarios/yo/alertas/${proxima}`, tokens.cliente).expect(204);
      await pedir('delete', `usuarios/yo/alertas/${proxima}`, tokens.cliente).expect(204);
      expect((await pedir('get', 'usuarios/yo/alertas', tokens.cliente)).body).toEqual([]);
    });

    it('nadie marca como leída la notificación de otra cuenta', async () => {
      for (const token of [tokens.cliente, tokens.cliente, tokens.admin]) {
        await base.query(`insert into notificaciones (usuario_id, tipo, titulo, mensaje) values ($1, 'sistema', 'Hola', 'Hola')`, [
          await idDe(token),
        ]);
      }
      const [una] = await mias();
      await pedir('put', `usuarios/yo/notificaciones/${una.id}/leida`, tokens.admin).expect(404);
      expect((await mias()).map((n: any) => n.leida)).toEqual([false, false]);
      await pedir('put', `usuarios/yo/notificaciones/${una.id}/leida`, tokens.cliente).expect(204);
      expect((await mias()).filter((n: any) => n.leida)).toHaveLength(1);
      await pedir('put', 'usuarios/yo/notificaciones/leidas', tokens.cliente).expect(204);
      expect((await mias()).every((n: any) => n.leida)).toBe(true);
      expect((await mias(tokens.admin))[0].leida).toBe(false);
    });
  });

  it('los datos de prueba traen códigos listos para validar y reseñas', async () => {
    const { porEmpezar } = await cargarDatos(base);
    for (const codigo of Object.values(porEmpezar)) {
      expect((await pedir('get', `validacion/entrada/${codigo}`, tokens.admin)).body.puede_validar).toBe(true);
    }
    expect((await pedir('get', `validacion/candy/${porEmpezar.conCandy}`, tokens.admin)).body).toMatchObject({
      puede_validar: true,
      compra: { productos: expect.arrayContaining([{ nombre: 'Gaseosa', cantidad: 2 }]) },
    });
    expect((await pedir('get', 'puntuaciones')).body).toHaveLength(3);
    const vistas = (await pedir('get', 'usuarios/yo/peliculas', tokens.cliente)).body;
    expect(vistas.map((v: any) => v.estrellas).sort()).toEqual([5, null]);
  });
});
