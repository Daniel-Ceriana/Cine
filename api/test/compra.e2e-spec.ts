import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { CompraDetalle, EleccionCompra, Reserva, Rol } from '@picture-house/compartido';
import { get } from 'node:http';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module.js';
import { CuentasInicialesService } from '../src/auth/cuentas-iniciales.service.js';
import { hoyAr, sumarDias } from '../src/comun/fechas-ar.js';
import { configurarApp } from '../src/configurar-app.js';

const FOTO = '/productos/gaseosa.svg';
const NADIE = '00000000-0000-4000-8000-000000000000';
const dia = (n: number) => sumarDias(hoyAr(), n);
type Metodo = 'get' | 'post' | 'put' | 'delete';
interface Cuenta {
  id: string;
  token: string;
}

describe('Compra (e2e)', () => {
  let app: INestApplication<App>;
  let base: DataSource;
  let admin: string;
  let funcion: string; // Dune, mañana a las 20:00, $ 5.000
  let gaseosa: string; // $ 3.000 o 3.000 puntos
  let combo: string; // $ 8.000: dos gaseosas
  let ip = 0;

  beforeAll(async () => {
    const modulo = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = modulo.createNestApplication();
    configurarApp(app);
    await app.listen(0); // escuchando de verdad: hace falta para los pedidos a la vez y para el mapa en vivo
    base = app.get(DataSource);
  });

  beforeEach(async () => {
    await base.query(`truncate usuarios, log_actividad, peliculas, generos, salas, butacas, imagenes, combos, productos,
      categorias_producto, cupones, recompensas cascade`);
    await base.query('update promociones_2x1 set activa = false');
    await base.query(`update configuracion set valor = case clave when 'max_butacas_por_compra' then 4 when 'max_unidades_candy' then 5
      when 'recargo_vip' then 2000 when 'minutos_reserva' then 5 when 'horas_cancelacion' then 2 else valor end`);
    await base.query(`insert into cupones (nombre, tipo, porcentaje) values ('Primera compra', 'primera_compra', 20)`);
    await base.query(`insert into recompensas (nombre, tipo, costo_puntos) values ('Entrada', 'entrada', 5000)`);
    await base.query(`insert into generos (id, nombre) values (1, 'Acción')`);
    await base.query(
      `insert into imagenes (url, nombre, carpeta, base) values ('${FOTO}', 'Foto', 'productos', true), ('/p.jpg', 'Póster', 'peliculas', true)`,
    );
    await base.query(`insert into butacas values ('A1', 'A', 1, 1, 'normal'), ('A2', 'A', 1, 2, 'normal'), ('A3', 'A', 1, 3, 'normal'),
      ('A4', 'A', 1, 4, 'normal'), ('A10', 'A', 1, 10, 'normal'), ('V1', 'V', 2, 1, 'vip')`);
    await app.get(CuentasInicialesService).onApplicationBootstrap();
    admin = await tokenDe('admin');

    await crear('salas', { numero: 1, nombre: 'Sala 1', formato: '2D', activa: true });
    funcion = await crearFuncion();
    const categoria_id = await crear('categorias', { nombre: 'Bebidas', activa: true });
    const comun = { descripcion: null, imagen_url: FOTO, activo: true };
    gaseosa = await crear('productos', { ...comun, nombre: 'Gaseosa', precio: 3000, costo_puntos: 3000, categoria_id });
    const items = [{ producto_id: gaseosa, cantidad: 2 }];
    combo = await crear('combos', { ...comun, nombre: 'Combo Pareja', precio: 8000, destacado: false, items });
  });

  afterAll(() => app.close());

  // ---------------------------------------------------------------- ayudas

  // Cada pedido sale de otra "conexión", para que el límite de reservas no moleste a las pruebas
  const pedir = (metodo: Metodo, ruta: string, token?: string, datos?: object, desde = `10.3.${ip >> 8}.${ip++ & 255}`) => {
    const pedido = request(app.getHttpServer())[metodo](`/api/${ruta}`).set('cf-connecting-ip', desde);
    if (token) pedido.set('Authorization', `Bearer ${token}`);
    return datos ? pedido.send(datos) : pedido;
  };
  const tokenDe = async (rol: Rol): Promise<string> =>
    (await pedir('post', 'auth/acceso-rapido', undefined, { rol }).expect(200)).body.token;
  const crear = async (que: string, datos: object): Promise<string> =>
    (await pedir('post', `admin/${que}`, admin, datos).expect(201)).body.id;
  const crearFuncion = async (pelicula: object = {}, hora = '20:00'): Promise<string> => {
    const pelicula_id = await crear('peliculas', {
      nombre: 'Dune',
      sinopsis: 'Una familia y un desierto.',
      imagen_url: '/p.jpg',
      duracion_minutos: 90,
      restriccion_edad: 0,
      fecha_estreno: dia(-10),
      precio_preventa: 0,
      dias_preventa: 0,
      activa: true,
      destacada: false,
      genero_ids: [1],
      ...pelicula,
    });
    const datos = {
      pelicula_id,
      formato: '2D',
      idioma: 'castellano',
      precio_base: 5000,
      con_preventa: false,
      fechas: [dia(1)],
      horas: [hora],
    };
    await pedir('post', 'admin/funciones', admin, datos).expect(201);
    return (await base.query('select id from funciones where pelicula_id = $1', [pelicula_id]))[0].id;
  };
  const registrar = async (
    nombre: string,
    saldo: { puntos?: number; credito?: number } = {},
    nacimiento = '1990-01-01',
  ): Promise<Cuenta> => {
    const datos = {
      nombre,
      apellido: 'Prueba',
      email: `${nombre}@example.com`,
      password: 'clave-de-prueba',
      fecha_nacimiento: nacimiento,
    };
    const { body } = await pedir('post', 'auth/registro', undefined, datos).expect(201);
    await base.query('update usuarios set puntos = $1, credito = $2 where id = $3', [
      saldo.puntos ?? 0,
      saldo.credito ?? 0,
      body.usuario.id,
    ]);
    return { id: body.usuario.id, token: body.token };
  };
  const saldoDe = async ({ id }: Cuenta) =>
    (await base.query('select puntos, credito::float from usuarios where id = $1', [id]))[0];

  const reservar = async (butacas: string[], token?: string, funcion_id = funcion): Promise<Reserva> =>
    (await pedir('post', 'reservas', token, { funcion_id, butacas }).expect(201)).body;
  const eleccion = (cambios: Partial<EleccionCompra> = {}): EleccionCompra => ({
    productos: [],
    combos: [],
    usar_puntos: false,
    puntos_a_mano: null,
    usar_credito: false,
    ...cambios,
  });
  const elegir = async (id: string, cambios: Partial<EleccionCompra>, token?: string): Promise<Reserva> =>
    (await pedir('put', `reservas/${id}`, token, eleccion(cambios)).expect(200)).body;
  const VISITANTE = { nombre: 'Vera Visitante', email: 'Vera@Example.com' };
  const pagar = ({ id, calculo }: Reserva, token?: string, datos: object = token ? {} : VISITANTE) =>
    pedir('post', `reservas/${id}/pago`, token, { huella: calculo!.huella, ...datos });
  const comprar = async (butacas: string[], token?: string, elegido?: Partial<EleccionCompra>): Promise<CompraDetalle> => {
    let reserva = await reservar(butacas, token);
    if (elegido) reserva = await elegir(reserva.id, elegido, token);
    return (await pagar(reserva, token).expect(200)).body;
  };
  const vencer = (id: string) =>
    base.query(`update compras set expira_at = now() - interval '1 second' where id = $1`, [id]);
  const mapa = async (): Promise<Record<string, string>> => {
    const { body } = await pedir('get', `funciones/${funcion}/butacas`).expect(200);
    return Object.fromEntries(body.map((b: any) => [b.codigo, b.estado]));
  };
  // La base solo acepta horarios múltiplos de 5 minutos: se redondea para abajo
  const empiezaEn = (minutos: number) =>
    base.query(`update funciones set inicio = date_bin('5 minutes', now(), 'epoch') + $1 * interval '1 minute'`, [minutos]);
  const estados = (respuestas: { status: number }[]) => respuestas.map((r) => r.status).sort((a, b) => a - b);

  // ---------------------------------------------------------------- mapa y reserva

  describe('reservar', () => {
    it('el mapa muestra lo ocupado, sin decir por quién', async () => {
      const { id, segundos } = await reservar(['A2', 'A1']);
      expect(segundos).toBeGreaterThan(290);
      await comprar(['V1']);
      const { body } = await pedir('get', `funciones/${funcion}/butacas`).expect(200);
      expect(body).toHaveLength(3);
      expect(body).toContainEqual({ codigo: 'A1', estado: 'reservada', segundos: expect.any(Number) });
      expect(body).toContainEqual({ codigo: 'V1', estado: 'vendida', segundos: null });

      await vencer(id);
      expect(await mapa()).toEqual({ V1: 'vendida' });
    });

    it('calcula sin reservar', async () => {
      const datos = {
        funcion_id: funcion,
        butacas: ['A1', 'V1'],
        eleccion: eleccion({ combos: [{ combo_id: combo, cantidad: 1 }] }),
      };
      const { body } = await pedir('post', 'reservas/calculo', undefined, datos).expect(200);
      expect(body).toMatchObject({
        entradas: 10_000,
        recargo_vip: 2000,
        candy: 8000,
        total: 20_000,
        saldo: null,
        cupon: null,
      });
      expect(await mapa()).toEqual({});
      expect(await base.query('select 1 from compras')).toEqual([]);
    });

    it('dos personas por la misma butaca a la vez: una sola la consigue, y la otra sabe cuál le falta', async () => {
      for (let vuelta = 0; vuelta < 5; vuelta++) {
        const respuestas = await Promise.all([
          pedir('post', 'reservas', undefined, { funcion_id: funcion, butacas: ['A1', 'A2'] }),
          pedir('post', 'reservas', undefined, { funcion_id: funcion, butacas: ['A3', 'A2'] }),
        ]);
        expect(estados(respuestas)).toEqual([201, 409]);
        expect(respuestas.find((r) => r.status === 409)!.body).toMatchObject({
          motivo: 'butacas_ocupadas',
          butacas: ['A2'],
        });
        expect(Object.keys(await mapa())).toHaveLength(2);
        await pedir('delete', `reservas/${respuestas.find((r) => r.status === 201)!.body.id}`).expect(204);
        expect(await mapa()).toEqual({});
      }
    });

    it('una reserva vencida la libera quien quiere esas butacas, aunque sean varios a la vez', async () => {
      const vieja = await reservar(['A1', 'A2', 'A3']);
      await vencer(vieja.id);
      const pedidos = ['A1', 'A1', 'A1'].map((b) =>
        pedir('post', 'reservas', undefined, { funcion_id: funcion, butacas: [b] }),
      );
      expect(estados(await Promise.all(pedidos))).toEqual([201, 409, 409]);
      expect(await mapa()).toEqual({ A1: 'reservada' });
    });

    it('al cambiar de butacas, si le ganan una conserva las que tenía', async () => {
      const mia = await reservar(['A1', 'A2']);
      await reservar(['A3']);
      const res = await pedir('put', `reservas/${mia.id}/butacas`, undefined, { butacas: ['A2', 'A3'] }).expect(409);
      expect(res.body.butacas).toEqual(['A3']);
      expect((await pedir('get', `reservas/${mia.id}`).expect(200)).body).toMatchObject({
        estado: 'vigente',
        butacas: ['A1', 'A2'],
      });

      const cambiada = await pedir('put', `reservas/${mia.id}/butacas`, undefined, { butacas: ['A10', 'A2'] }).expect(200);
      expect(cambiada.body).toMatchObject({ id: mia.id, butacas: ['A2', 'A10'] });
      expect(await mapa()).toEqual({ A2: 'reservada', A10: 'reservada', A3: 'reservada' });
    });

    it('pedir las mismas butacas no estira el tiempo', async () => {
      const { id } = await reservar(['A1']);
      await base.query(`update compras set expira_at = now() + interval '30 seconds' where id = $1`, [id]);
      const { body } = await pedir('put', `reservas/${id}/butacas`, undefined, { butacas: ['A1'] }).expect(200);
      expect(body.segundos).toBeLessThanOrEqual(31);
    });

    it('vencida no se puede pagar, pero se vuelve a reservar con todo lo elegido', async () => {
      const { id } = await reservar(['A1']);
      const reserva = await elegir(id, { productos: [{ producto_id: gaseosa, cantidad: 2 }] });
      await vencer(id);
      expect((await pagar(reserva).expect(409)).body.motivo).toBe('reserva_vencida');
      expect((await pedir('get', `reservas/${id}`).expect(200)).body).toMatchObject({
        estado: 'vencida',
        segundos: 0,
        butacas: ['A1'],
      });

      const otra = await reservar(['A1']);
      await pedir('put', `reservas/${id}/butacas`, undefined, { butacas: ['A1'] }).expect(409);
      await pedir('delete', `reservas/${otra.id}`).expect(204);
      const nueva = (await pedir('put', `reservas/${id}/butacas`, undefined, { butacas: ['A1'] }).expect(200)).body;
      expect(nueva).toMatchObject({ estado: 'vigente', eleccion: { productos: [{ producto_id: gaseosa, cantidad: 2 }] } });
      await pagar(nueva).expect(200);
    });

    it('rechaza lo que no se puede reservar', async () => {
      const pedirButacas = (butacas: string[], funcion_id = funcion) =>
        pedir('post', 'reservas', undefined, { funcion_id, butacas });
      expect((await pedirButacas(['A1', 'A2', 'A3', 'A4', 'A10']).expect(400)).body.mensaje).toContain('hasta 4 butacas');
      await pedirButacas([]).expect(400);
      await pedirButacas(['A1', 'A1']).expect(400);
      await pedirButacas(['Z9']).expect(400);
      await pedirButacas(['A1'], NADIE).expect(404);
      await empiezaEn(0);
      await pedirButacas(['A1']).expect(409);
      expect(await base.query('select 1 from compras')).toEqual([]);
    });

    it('frena a quien reserva una y otra vez desde la misma conexión', async () => {
      const intento = () => pedir('post', 'reservas', undefined, { funcion_id: funcion, butacas: ['A1'] }, '10.9.9.9');
      await intento().expect(201);
      for (let i = 0; i < 9; i++) await intento().expect(409);
      await intento().expect(429);
      await reservar(['A2']); // otra conexión sigue pudiendo
    });

    it('un token que no vale no pasa como visitante', async () => {
      await pedir('post', 'reservas', 'cualquiera', { funcion_id: funcion, butacas: ['A1'] }).expect(401);
    });
  });

  // ---------------------------------------------------------------- pago

  describe('pagar', () => {
    it('sin cuenta: pide nombre y email, y deja la entrada con sus renglones', async () => {
      const { id } = await reservar(['V1', 'A1']);
      const reserva = await elegir(id, {
        productos: [{ producto_id: gaseosa, cantidad: 1 }],
        combos: [{ combo_id: combo, cantidad: 1 }],
      });
      expect((await pagar(reserva, undefined, {}).expect(400)).body.campo).toBe('nombre');
      expect((await pagar(reserva, undefined, { nombre: 'Vera' }).expect(400)).body.campo).toBe('email');

      const { body } = await pagar(reserva).expect(200);
      expect(body).toMatchObject({
        id,
        codigo: expect.stringMatching(/^[2-9A-Z]{4}-[2-9A-Z]{4}$/),
        estado: 'pagada',
        nombre: 'Vera Visitante',
        email: 'vera@example.com',
        subtotal: 23_000,
        total: 23_000,
        tiene_candy: true,
        candy_subtotal: 11_000,
        puntos_ganados: 0,
        compra_butacas: [{ butaca_codigo: 'A1' }, { butaca_codigo: 'V1' }],
        compra_combos: [{ nombre: 'Combo Pareja', cantidad: 1 }],
      });
      expect(body.compra_items).toHaveLength(2);
      expect(body.compra_items).toContainEqual({
        nombre: 'Gaseosa',
        cantidad: 1,
        precio_unitario: 3000,
        puntos_unitarios: 0,
        combo_nombre: null,
      });
      expect(body.compra_items).toContainEqual({
        nombre: 'Gaseosa',
        cantidad: 2,
        precio_unitario: 0,
        puntos_unitarios: 0,
        combo_nombre: 'Combo Pareja',
      });
      expect(await base.query('select butaca_codigo as b, precio::int, estado from compra_butacas order by 1')).toEqual([
        { b: 'A1', precio: 5000, estado: 'vendida' },
        { b: 'V1', precio: 7000, estado: 'vendida' },
      ]);
      expect(await mapa()).toEqual({ A1: 'vendida', V1: 'vendida' });
    });

    it('doble clic: un solo cobro y la misma entrada', async () => {
      const ana = await registrar('ana', { credito: 1000 });
      const { id } = await reservar(['A1'], ana.token);
      const reserva = await elegir(id, { usar_credito: true }, ana.token);
      const respuestas = await Promise.all([1, 2, 3].map(() => pagar(reserva, ana.token)));
      expect(estados(respuestas)).toEqual([200, 200, 200]);
      expect(new Set(respuestas.map((r) => r.body.codigo)).size).toBe(1);
      // 5.000 con 20 % de primera compra = 4.000: 1.000 de crédito y 3.000 en dinero, que dan 3.000 puntos
      expect(await saldoDe(ana)).toEqual({ puntos: 3000, credito: 0 });
      expect(await base.query('select tipo, titulo from notificaciones')).toEqual([
        { tipo: 'compra', titulo: 'Compra confirmada' },
      ]);
      expect(await base.query('select monto::int from credito_movimientos')).toEqual([{ monto: -1000 }]);
    });

    it('si cambió el precio no cobra: muestra la cuenta nueva y recién ahí se confirma', async () => {
      const reserva = await reservar(['A1']);
      await base.query('update funciones set precio_base = 6000');
      expect((await pagar(reserva).expect(409)).body.motivo).toBe('calculo_cambiado');
      expect(await mapa()).toEqual({ A1: 'reservada' });

      const { body: nueva } = await pedir('get', `reservas/${reserva.id}`).expect(200);
      expect(nueva.calculo.total).toBe(6000);
      expect((await pagar(nueva).expect(200)).body.total).toBe(6000);
    });

    it('lo que se dejó de vender sale de la compra, con un aviso', async () => {
      const { id } = await reservar(['A1']);
      const reserva = await elegir(id, { productos: [{ producto_id: gaseosa, cantidad: 9 }] });
      expect(reserva).toMatchObject({ calculo: { candy: 15_000 }, eleccion: { productos: [{ cantidad: 5 }] } }); // el tope es 5
      await base.query('update productos set activo = false');
      expect((await pagar(reserva).expect(409)).body.motivo).toBe('calculo_cambiado');
      const { body: nueva } = await pedir('get', `reservas/${id}`).expect(200);
      expect(nueva.calculo).toMatchObject({ candy: 0, avisos: ['Gaseosa ya no está a la venta: lo sacamos de tu compra.'] });
      expect((await pagar(nueva).expect(200)).body.tiene_candy).toBe(false);
    });

    it('dos pestañas a la vez: el crédito y la primera compra se usan una sola vez', async () => {
      const ana = await registrar('ana', { credito: 4000 });
      const pestanias: Reserva[] = [];
      for (const butaca of ['A1', 'A2']) {
        const { id } = await reservar([butaca], ana.token);
        pestanias.push(await elegir(id, { usar_credito: true }, ana.token));
      }
      expect(pestanias.map((p) => p.calculo!.a_pagar)).toEqual([0, 0]);

      const respuestas = await Promise.all(pestanias.map((p) => pagar(p, ana.token)));
      expect(estados(respuestas)).toEqual([200, 409]);
      expect(respuestas.find((r) => r.status === 409)!.body.motivo).toBe('calculo_cambiado');
      expect(await saldoDe(ana)).toEqual({ puntos: 0, credito: 0 });

      const perdedora = pestanias[respuestas.findIndex((r) => r.status === 409)];
      const { body: nueva } = await pedir('get', `reservas/${perdedora.id}`, ana.token).expect(200);
      expect(nueva.calculo).toMatchObject({ cupon: null, credito_usado: 0, a_pagar: 5000 });
    });

    it('con puntos: descuenta lo canjeado, suma lo ganado y lo explica en el historial', async () => {
      const ana = await registrar('ana', { puntos: 8500 });
      const { id } = await reservar(['A1', 'A2'], ana.token);
      const reserva = await elegir(id, { productos: [{ producto_id: gaseosa, cantidad: 2 }], usar_puntos: true }, ana.token);
      expect(reserva.calculo).toMatchObject({
        puntos_usados: 8000,
        cubierto_con_puntos: 8000,
        descuento_cupon: 1600,
        total: 6400,
      });

      const { body } = await pagar(reserva, ana.token).expect(200);
      expect(body).toMatchObject({
        subtotal: 8000,
        descuento: 1600,
        total: 6400,
        candy_subtotal: 3000,
        candy_descuento: 600,
      });
      expect(body.compra_items).toHaveLength(2); // una en dinero y otra con puntos
      expect(await saldoDe(ana)).toEqual({ puntos: 8500 - 8000 + 6400, credito: 0 });
      expect(await base.query('select tipo, puntos, descripcion from puntos_movimientos order by puntos')).toEqual([
        { tipo: 'canje', puntos: -8000, descripcion: 'Canje de 1 entrada y 1 producto para Dune' },
        { tipo: 'ganado', puntos: 6400, descripcion: 'Compra para Dune' },
      ]);
      expect(await base.query('select con_puntos as c, precio::int from compra_butacas order by precio')).toEqual([
        { c: true, precio: 0 },
        { c: false, precio: 5000 },
      ]);
    });

    it('la edad: con cuenta se controla; sin cuenta se declara', async () => {
      const adulta = await crearFuncion({ nombre: 'Terror', restriccion_edad: 18 }, '10:00');
      const nene = await registrar('nene', {}, dia(-365 * 15));
      const res = await pedir('post', 'reservas', nene.token, { funcion_id: adulta, butacas: ['A1'] }).expect(409);
      expect(res.body.motivo).toBe('edad');

      const reserva = await reservar(['A1'], undefined, adulta);
      expect((await pagar(reserva).expect(400)).body.campo).toBe('mayor_declarado');
      expect((await pedir('post', `reservas/${reserva.id}/cuenta`, nene.token).expect(409)).body.motivo).toBe('edad');
      await pagar(reserva, undefined, { ...VISITANTE, mayor_declarado: true }).expect(200);
      expect(await base.query('select mayor_declarado as m from compras')).toEqual([{ m: true }]);
    });

    it('si el cine cancela la función en el medio, no cobra', async () => {
      const reserva = await reservar(['A1']);
      await pedir('post', `admin/funciones/${funcion}/cancelar`, admin, { alcance: 'una' });
      expect(await base.query('select activa from funciones')).toEqual([{ activa: false }]);
      expect((await pagar(reserva).expect(409)).body.mensaje).toContain('No se te cobró nada');
      expect((await pedir('get', `reservas/${reserva.id}`).expect(200)).body).toMatchObject({
        estado: 'cancelada',
        calculo: null,
        compra: null,
      });
    });
  });

  // ---------------------------------------------------------------- cuentas

  describe('de quién es', () => {
    it('una reserva empezada sin cuenta pasa a la cuenta, con sus beneficios', async () => {
      const ana = await registrar('ana');
      const { id } = await reservar(['A1']);
      await elegir(id, { productos: [{ producto_id: gaseosa, cantidad: 1 }] });
      await pedir('post', `reservas/${id}/cuenta`).expect(401);
      const { body } = await pedir('post', `reservas/${id}/cuenta`, ana.token).expect(200);
      expect(body).toMatchObject({ con_cuenta: true, calculo: { candy: 3000, beneficio: 'cupon', total: 6400 } });
      expect((await pagar(body, ana.token).expect(200)).body.email).toBe('ana@example.com');
    });

    it('nadie llega a la reserva ni a la compra de otra cuenta', async () => {
      const [ana, beto] = [await registrar('ana'), await registrar('beto')];
      const reserva = await reservar(['A1'], ana.token);
      for (const token of [beto.token, admin, undefined]) {
        await pedir('get', `reservas/${reserva.id}`, token).expect(404);
        await pedir('put', `reservas/${reserva.id}`, token, eleccion()).expect(404);
        await pedir('put', `reservas/${reserva.id}/butacas`, token, { butacas: ['A2'] }).expect(404);
        await pedir('delete', `reservas/${reserva.id}`, token).expect(404);
        await pagar(reserva, token, VISITANTE).expect(404);
      }
      await pedir('post', `reservas/${reserva.id}/cuenta`, beto.token).expect(404);
      await pagar(reserva, ana.token).expect(200);

      await pagar(reserva, beto.token).expect(404); // tampoco la devuelve ya pagada
      await pedir('post', `usuarios/yo/compras/${reserva.id}/cancelar`, beto.token).expect(404);
      expect((await pedir('get', 'usuarios/yo/compras', beto.token).expect(200)).body).toEqual([]);
      expect((await pedir('get', 'usuarios/yo/compras', ana.token).expect(200)).body).toMatchObject([{ id: reserva.id }]);
      await pedir('get', 'usuarios/yo/compras').expect(401);
    });

    it('la entrada se recupera con el código y el email, y el error no dice cuál está mal', async () => {
      const { codigo, id } = await comprar(['A1']);
      const buscar = (c: string, email: string) => pedir('post', 'entradas/buscar', undefined, { codigo: c, email });
      const escrito = codigo.toLowerCase().replace('-', ' ');
      expect((await buscar(escrito, ' VERA@example.com ').expect(200)).body.id).toBe(id);
      const mal = [
        await buscar(codigo, 'otra@example.com').expect(404),
        await buscar('AAAA-AAAA', 'vera@example.com').expect(404),
      ];
      expect(mal[0].body).toEqual(mal[1].body);
    });

    it('una reserva sin pagar no aparece como entrada', async () => {
      const ana = await registrar('ana');
      const { id } = await reservar(['A1'], ana.token);
      const [{ codigo }] = await base.query('select codigo from compras where id = $1', [id]);
      expect((await pedir('get', 'usuarios/yo/compras', ana.token).expect(200)).body).toEqual([]);
      await pedir('post', 'entradas/buscar', undefined, { codigo, email: 'ana@example.com' }).expect(404);
    });
  });

  // ---------------------------------------------------------------- cancelar

  describe('cancelar', () => {
    const cancelar = (id: string, { token }: Cuenta) => pedir('post', `usuarios/yo/compras/${id}/cancelar`, token);

    it('devuelve el total como crédito una sola vez, y libera la butaca', async () => {
      const ana = await registrar('ana', { credito: 1000 });
      const { id } = await comprar(['A1'], ana.token, { usar_credito: true });
      const respuestas = await Promise.all([cancelar(id, ana), cancelar(id, ana)]);
      expect(estados(respuestas)).toEqual([200, 409]);
      expect(respuestas.find((r) => r.status === 200)!.body).toMatchObject({
        estado: 'cancelada',
        cancelada_motivo: 'cliente',
      });
      expect(await saldoDe(ana)).toEqual({ puntos: 0, credito: 4000 });
      expect(await mapa()).toEqual({});
      expect((await pedir('get', 'usuarios/yo/compras', ana.token)).body).toMatchObject([{ id, estado: 'cancelada' }]);
      // Recupera la primera compra
      expect((await reservar(['A1'], ana.token)).calculo).toMatchObject({ beneficio: 'cupon' });
    });

    it('no se puede sobre la hora ni con la entrada usada', async () => {
      const ana = await registrar('ana');
      const { id } = await comprar(['A1'], ana.token);
      await base.query('update compras set entrada_validada_at = now()');
      await cancelar(id, ana).expect(409);
      await base.query('update compras set entrada_validada_at = null');
      await empiezaEn(120);
      expect((await cancelar(id, ana).expect(409)).body.mensaje).toContain('hasta 2 horas antes');
      await empiezaEn(125);
      await cancelar(id, ana).expect(200);
    });
  });

  // ---------------------------------------------------------------- en vivo

  it('el mapa en vivo avisa cuando se reserva, se vende y se libera', async () => {
    const { port } = new URL(await app.getUrl());
    let recibido = '';
    const conexion = get(`http://127.0.0.1:${port}/api/funciones/${funcion}/butacas/eventos`);
    await new Promise<void>((listo, error) => {
      conexion.on('error', error);
      conexion.on('response', (res) => {
        expect(res.headers['content-type']).toContain('text/event-stream');
        expect(res.headers['access-control-allow-origin']).toBe('*'); // la web se conecta desde otro dominio
        res.on('data', (parte) => (recibido += parte));
        res.on('error', () => {}); // al cortarla nosotros
        listo();
      });
    });
    const cambios = () =>
      recibido
        .split('\n')
        .filter((l) => l.startsWith('data: ['))
        .flatMap((l) => JSON.parse(l.slice(6)))
        .map((c: any) => `${c.codigo} ${c.estado}`);

    const otra = await crearFuncion({ nombre: 'Otra' }, '10:00');
    await reservar(['A4'], undefined, otra); // la de otra función no se tiene que ver
    const reserva = await reservar(['A1']);
    const { body: cambiada } = await pedir('put', `reservas/${reserva.id}/butacas`, undefined, { butacas: ['A2'] }).expect(
      200,
    );
    await pagar(cambiada).expect(200);
    await vi.waitFor(() => expect(cambios()).toEqual(['A1 reservada', 'A1 libre', 'A2 reservada', 'A2 vendida']));
    conexion.on('error', () => {});
    conexion.destroy();
  });
});
