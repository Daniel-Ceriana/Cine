import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { Combo, Producto, Rol } from '@picture-house/compartido';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module.js';
import { CuentasInicialesService } from '../src/auth/cuentas-iniciales.service.js';
import { configurarApp } from '../src/configurar-app.js';
import { cargarDatos } from '../src/datos/cargar-datos.js';
import { LogService } from '../src/log/log.service.js';

const FOTO = '/productos/gaseosa.svg';
const NADIE = '00000000-0000-4000-8000-000000000000';

describe('Candy y beneficios (e2e)', () => {
  let app: INestApplication<App>;
  let base: DataSource;
  let admin: string; // token
  let ip = 0;

  beforeAll(async () => {
    const modulo = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = modulo.createNestApplication();
    configurarApp(app);
    await app.init();
    base = app.get(DataSource);
  });

  beforeEach(async () => {
    await base.query(`truncate usuarios, log_actividad, imagenes, combos, productos, categorias_producto, cupones, recompensas,
      peliculas, salas, butacas cascade`);
    await base.query('update promociones_2x1 set activa = false');
    await base.query(`insert into cupones (nombre, tipo, porcentaje) values ('Primera compra', 'primera_compra', 20)`);
    await base.query(`insert into recompensas (nombre, tipo, costo_puntos) values ('Entrada', 'entrada', 5000)`);
    await base.query(`insert into imagenes (url, nombre, carpeta, base) values ('${FOTO}', 'Gaseosa', 'productos', true)`);
    await app.get(CuentasInicialesService).onApplicationBootstrap();
    admin = await tokenDe('admin');
  });

  afterEach(() => vi.restoreAllMocks());
  afterAll(() => app.close());

  // ---------------------------------------------------------------- ayudas

  const pedir = (metodo: 'get' | 'post' | 'put' | 'delete', ruta: string, token?: string, datos?: object) => {
    const pedido = request(app.getHttpServer())[metodo](`/api/${ruta}`);
    if (token) pedido.set('Authorization', `Bearer ${token}`);
    return datos ? pedido.send(datos) : pedido;
  };
  const sesion = (ruta: string, datos: object) =>
    request(app.getHttpServer()).post(`/api/auth/${ruta}`).set('cf-connecting-ip', `10.2.0.${++ip}`).send(datos);
  const tokenDe = async (rol: Rol): Promise<string> => (await sesion('acceso-rapido', { rol }).expect(200)).body.token;
  const registrar = async (nombre: string, fecha_nacimiento = '1990-01-01'): Promise<{ id: string; token: string }> => {
    const datos = { nombre, apellido: 'Prueba', email: `${nombre}@example.com`, password: 'clave-de-prueba', fecha_nacimiento };
    const { body } = await sesion('registro', datos).expect(201);
    return { id: body.usuario.id, token: body.token };
  };

  const crearCategoria = async (nombre = 'Bebidas', activa = true): Promise<string> =>
    (await pedir('post', 'admin/categorias', admin, { nombre, activa }).expect(201)).body.id;
  const datosProducto = (categoria_id: string, cambios: object = {}) => ({
    nombre: 'Gaseosa',
    descripcion: null,
    precio: 3500,
    costo_puntos: null,
    categoria_id,
    imagen_url: FOTO,
    activo: true,
    ...cambios,
  });
  const crearProducto = async (categoria_id: string, cambios: object = {}): Promise<string> =>
    (await pedir('post', 'admin/productos', admin, datosProducto(categoria_id, cambios)).expect(201)).body.id;
  const datosCombo = (items: [string, number][], cambios: object = {}) => ({
    nombre: 'Combo Pareja',
    descripcion: null,
    precio: 6000,
    imagen_url: FOTO,
    activo: true,
    destacado: false,
    items: items.map(([producto_id, cantidad]) => ({ producto_id, cantidad })),
    ...cambios,
  });
  const crearCombo = async (items: [string, number][], cambios: object = {}): Promise<string> =>
    (await pedir('post', 'admin/combos', admin, datosCombo(items, cambios)).expect(201)).body.id;
  const nombresDe = async (ruta: string, token?: string): Promise<string[]> =>
    (await pedir('get', ruta, token).expect(200)).body.map((x: { nombre: string }) => x.nombre);
  const log = (): Promise<{ accion: string; entidad: string; descripcion: string; detalle: any }[]> =>
    base.query('select accion, entidad, descripcion, detalle from log_actividad order by created_at');
  const vaciarLog = () => base.query('truncate log_actividad');

  // ---------------------------------------------------------------- permisos

  describe('permisos', () => {
    const rutas: ['get' | 'post' | 'put' | 'delete', string][] = [
      ...['categorias', 'productos', 'combos'].flatMap((r): ['get' | 'post' | 'put' | 'delete', string][] => [
        ['get', `admin/${r}`],
        ['post', `admin/${r}`],
        ['put', `admin/${r}/orden`],
        ['put', `admin/${r}/${NADIE}`],
        ['delete', `admin/${r}/${NADIE}`],
      ]),
      ['get', 'admin/cupones'],
      ['post', 'admin/cupones'],
      ['put', `admin/cupones/${NADIE}`],
      ['delete', `admin/cupones/${NADIE}`],
      ['get', 'admin/recompensas'],
      ['put', `admin/recompensas/${NADIE}`],
      ['put', 'admin/promociones-2x1/2'],
    ];

    it.each(rutas)('%s %s: 401 sin sesión y 403 con otro rol', async (metodo, ruta) => {
      await pedir(metodo, ruta).expect(401);
      for (const rol of ['cliente', 'empleado_entradas', 'empleado_candy'] as const) {
        await pedir(metodo, ruta, await tokenDe(rol)).expect(403);
      }
    });

    it('un visitante ve lo que está a la venta, pero no los cupones ni datos de una cuenta', async () => {
      for (const ruta of ['candy', 'combos', 'recompensas', 'promociones-2x1']) await pedir('get', ruta).expect(200);
      for (const ruta of ['usuarios/yo/cupon', 'usuarios/yo/puntos', 'usuarios/yo/credito']) await pedir('get', ruta).expect(401);
      await pedir('get', 'cupones').expect(404);
    });
  });

  // ---------------------------------------------------------------- categorías y productos

  describe('categorías y productos', () => {
    it('el público ve solo lo activo; el admin, todo', async () => {
      const bebidas = await crearCategoria();
      const oculta = await crearCategoria('Oculta', false);
      await crearCategoria('Vacía');
      await crearProducto(bebidas);
      await crearProducto(bebidas, { nombre: 'Agua', activo: false });
      await crearProducto(oculta, { nombre: 'Chocolate' });

      const { body } = await pedir('get', 'candy').expect(200);
      expect(body.map((c: any) => [c.nombre, c.productos.map((p: Producto) => p.nombre)])).toEqual([['Bebidas', ['Gaseosa']]]);
      expect(await nombresDe('admin/productos', admin)).toHaveLength(3);
      expect(await nombresDe('admin/categorias', admin)).toHaveLength(3);
    });

    it('el log dice el nombre de la categoría y solo lo que cambió', async () => {
      const bebidas = await crearCategoria();
      const otra = await crearCategoria('Golosinas');
      const id = await crearProducto(bebidas);
      await vaciarLog();
      await pedir('put', `admin/productos/${id}`, admin, datosProducto(otra, { precio: 4000 })).expect(200);
      await pedir('put', `admin/productos/${id}`, admin, datosProducto(otra, { precio: 4000 })).expect(200); // sin cambios
      await pedir('put', `admin/productos/${id}`, admin, datosProducto(otra, { precio: 4000, activo: false })).expect(200);
      expect(await log()).toEqual([
        {
          accion: 'modificar',
          entidad: 'producto',
          descripcion: 'Modificó el producto "Gaseosa"',
          detalle: { cambios: { precio: { antes: 3500, despues: 4000 }, categoria: { antes: 'Bebidas', despues: 'Golosinas' } } },
        },
        expect.objectContaining({ accion: 'desactivar', descripcion: 'Desactivó el producto "Gaseosa"' }),
      ]);
    });

    it('rechaza nombres repetidos, precios en 0, imágenes de afuera y categorías que no existen', async () => {
      const bebidas = await crearCategoria();
      await crearProducto(bebidas);
      const error = async (datos: object, estado: number) =>
        (await pedir('post', 'admin/productos', admin, datos).expect(estado)).body;
      expect(await error(datosProducto(bebidas, { nombre: 'GASEOSA' }), 409)).toMatchObject({ campo: 'nombre' });
      expect(await error(datosProducto(bebidas, { nombre: 'Agua', precio: 0 }), 400)).toMatchObject({ campo: 'precio' });
      expect(await error(datosProducto(bebidas, { nombre: 'Agua', costo_puntos: 0 }), 400)).toMatchObject({ campo: 'costo_puntos' });
      expect(await error(datosProducto(bebidas, { nombre: 'Agua', imagen_url: 'https://x.com/a.png' }), 400)).toMatchObject({
        campo: 'imagen_url',
      });
      expect(await error(datosProducto(NADIE, { nombre: 'Agua' }), 400)).toMatchObject({ campo: 'categoria_id' });
      expect((await pedir('post', 'admin/categorias', admin, { nombre: 'bebidas', activa: true }).expect(409)).body.mensaje).toMatch(
        /Ya existe una categoría/,
      );
    });

    it('no elimina una categoría con productos ni un producto que está en un combo', async () => {
      const bebidas = await crearCategoria();
      const gaseosa = await crearProducto(bebidas);
      const combo = await crearCombo([[gaseosa, 1]]);
      expect((await pedir('delete', `admin/categorias/${bebidas}`, admin).expect(409)).body.mensaje).toMatch(/tiene productos/);
      expect((await pedir('delete', `admin/productos/${gaseosa}`, admin).expect(409)).body.mensaje).toMatch(/está en un combo/);
      await pedir('delete', `admin/combos/${combo}`, admin).expect(204);
      await pedir('delete', `admin/productos/${gaseosa}`, admin).expect(204);
      await pedir('delete', `admin/categorias/${bebidas}`, admin).expect(204);
      await pedir('delete', `admin/categorias/${bebidas}`, admin).expect(404);
    });

    it('uno nuevo, o que cambia de categoría, va al final', async () => {
      const bebidas = await crearCategoria();
      const otra = await crearCategoria('Golosinas');
      await crearProducto(bebidas, { nombre: 'Zumo' });
      await crearProducto(bebidas, { nombre: 'Agua' });
      const movido = await crearProducto(otra, { nombre: 'Alfajor' });
      await pedir('put', `admin/productos/${movido}`, admin, datosProducto(bebidas, { nombre: 'Alfajor' })).expect(200);
      const { body } = await pedir('get', 'candy').expect(200);
      expect(body[0].productos.map((p: Producto) => p.nombre)).toEqual(['Zumo', 'Agua', 'Alfajor']);
    });

    it('ordenar es un solo renglón en el log, y todo o nada', async () => {
      const bebidas = await crearCategoria();
      const ajeno = await crearProducto(await crearCategoria('Golosinas'), { nombre: 'Alfajor' });
      const [a, b, c] = [
        await crearProducto(bebidas, { nombre: 'Agua' }),
        await crearProducto(bebidas, { nombre: 'Birra' }),
        await crearProducto(bebidas, { nombre: 'Cola' }),
      ];
      await vaciarLog();

      await pedir('put', 'admin/productos/orden', admin, { ids: [c, a] }).expect(409); // falta uno
      await pedir('put', 'admin/productos/orden', admin, { ids: [c, a, ajeno] }).expect(409); // de otra categoría
      await pedir('put', 'admin/productos/orden', admin, { ids: [c, a, a] }).expect(400);
      expect(await log()).toEqual([]);

      await pedir('put', 'admin/productos/orden', admin, { ids: [c, a, b] }).expect(204);
      const { body } = await pedir('get', 'candy').expect(200);
      expect(body[0].productos.map((p: Producto) => p.nombre)).toEqual(['Cola', 'Agua', 'Birra']);
      expect(await log()).toEqual([
        {
          accion: 'modificar',
          entidad: 'producto',
          descripcion: 'Modificó el orden de los productos de "Bebidas"',
          detalle: { cambios: { orden: { antes: 'Agua, Birra, Cola', despues: 'Cola, Agua, Birra' } } },
        },
      ]);
    });

    it('si falla el log, el cambio se deshace', async () => {
      const bebidas = await crearCategoria();
      const id = await crearProducto(bebidas);
      vi.spyOn(app.get(LogService), 'registrar').mockRejectedValue(new Error('falla a propósito'));
      await pedir('put', `admin/productos/${id}`, admin, datosProducto(bebidas, { precio: 9999 })).expect(500);
      await pedir('delete', `admin/productos/${id}`, admin).expect(500);
      vi.restoreAllMocks();
      expect((await pedir('get', 'admin/productos', admin)).body).toMatchObject([{ id, precio: 3500 }]);
    });
  });

  // ---------------------------------------------------------------- combos

  describe('combos', () => {
    let bebidas: string;
    let gaseosa: string;
    let agua: string;

    beforeEach(async () => {
      bebidas = await crearCategoria();
      gaseosa = await crearProducto(bebidas);
      agua = await crearProducto(bebidas, { nombre: 'Agua' });
    });

    it('guarda el combo con sus productos y lo deja en el log en un solo renglón', async () => {
      await vaciarLog();
      const id = await crearCombo([[gaseosa, 2], [agua, 1]]);
      const { body } = await pedir('get', 'combos').expect(200);
      expect(body).toMatchObject([{ id, precio: 6000, combo_items: [{ producto_id: agua, cantidad: 1 }, { producto_id: gaseosa, cantidad: 2 }] }]);
      expect(body[0]).not.toHaveProperty('cantidad_entradas');

      await pedir('put', `admin/combos/${id}`, admin, datosCombo([[gaseosa, 3]])).expect(200);
      const renglones = await log();
      expect(renglones.map((r) => [r.accion, r.entidad])).toEqual([['crear', 'combo'], ['modificar', 'combo']]);
      expect(renglones[1].detalle).toEqual({ cambios: { productos: { antes: '1 Agua, 2 Gaseosa', despues: '3 Gaseosa' } } });
    });

    it('si un producto o su categoría están inactivos, el público no lo ve y el admin sí', async () => {
      await crearCombo([[gaseosa, 1], [agua, 1]]);
      const visibles = () => nombresDe('combos');
      expect(await visibles()).toEqual(['Combo Pareja']);

      await pedir('put', `admin/productos/${agua}`, admin, datosProducto(bebidas, { nombre: 'Agua', activo: false })).expect(200);
      expect(await visibles()).toEqual([]);
      const { body } = await pedir('get', 'admin/combos', admin).expect(200);
      expect((body[0] as Combo).combo_items.map((i) => i.productos.activo)).toEqual([false, true]);

      await pedir('put', `admin/productos/${agua}`, admin, datosProducto(bebidas, { nombre: 'Agua' })).expect(200);
      expect(await visibles()).toEqual(['Combo Pareja']);
      await pedir('put', `admin/categorias/${bebidas}`, admin, { nombre: 'Bebidas', activa: false }).expect(200);
      expect(await visibles()).toEqual([]);
    });

    it('se puede crear con un producto inactivo, pero no se vende hasta que se active', async () => {
      const cafe = await crearProducto(bebidas, { nombre: 'Café', activo: false });
      await crearCombo([[cafe, 1]]);
      expect(await nombresDe('combos')).toEqual([]);
    });

    it('rechaza combos sin productos, repetidos, con cantidad 0, con uno que no existe y los que traen entradas', async () => {
      const error = async (datos: object) => (await pedir('post', 'admin/combos', admin, datos).expect(400)).body.mensaje;
      expect(await error(datosCombo([]))).toMatch(/al menos un producto/);
      expect(await error(datosCombo([[agua, 1], [agua, 2]]))).toMatch(/repetidos/);
      expect(await error(datosCombo([[agua, 0]]))).toMatch(/1 o más/);
      expect(await error(datosCombo([[NADIE, 1]]))).toMatch(/no existe/);
      await pedir('post', 'admin/combos', admin, datosCombo([[agua, 1]], { cantidad_entradas: 2 })).expect(400);
      expect(await nombresDe('admin/combos', admin)).toEqual([]);
    });

    it('si falla el log al modificar, vuelven los productos que tenía', async () => {
      const id = await crearCombo([[gaseosa, 2]]);
      vi.spyOn(app.get(LogService), 'registrar').mockRejectedValue(new Error('falla a propósito'));
      await pedir('put', `admin/combos/${id}`, admin, datosCombo([[agua, 5]], { precio: 1 })).expect(500);
      vi.restoreAllMocks();
      expect((await pedir('get', 'combos')).body).toMatchObject([{ precio: 6000, combo_items: [{ producto_id: gaseosa, cantidad: 2 }] }]);
    });

    it('el público ve primero los destacados y después el orden del admin', async () => {
      const a = await crearCombo([[agua, 1]], { nombre: 'Combo A' });
      const b = await crearCombo([[agua, 1]], { nombre: 'Combo B' });
      const c = await crearCombo([[agua, 1]], { nombre: 'Combo C', destacado: true });
      await pedir('put', 'admin/combos/orden', admin, { ids: [b, a, c] }).expect(204);
      expect(await nombresDe('admin/combos', admin)).toEqual(['Combo B', 'Combo A', 'Combo C']);
      expect(await nombresDe('combos')).toEqual(['Combo C', 'Combo B', 'Combo A']);
    });
  });

  // ---------------------------------------------------------------- cupones

  describe('cupones', () => {
    const jubilados = { nombre: 'Jubilados', porcentaje: 30, edad_min: 51, edad_max: null, activo: true };
    const miCupon = async (token: string) => (await pedir('get', 'usuarios/yo/cupon', token).expect(200)).body.cupon;

    // Una compra ya pagada, directo en la base: las rutas de la compra llegan en P5e
    const comprar = async (usuarioId: string, estado: string) => {
      await base.query(`insert into peliculas (id, nombre, sinopsis, imagen_url, duracion_minutos, fecha_estreno)
        values ('${NADIE}', 'Dune', 'Arena', 'x', 90, '2020-01-01') on conflict do nothing`);
      await base.query(`insert into salas (id, numero, nombre, formato) values ('${NADIE}', 1, 'Sala', '2D') on conflict do nothing`);
      await base.query(`insert into funciones (id, pelicula_id, sala_id, inicio, fin_bloqueo, idioma, precio_base)
        values ('${NADIE}', '${NADIE}', '${NADIE}', '2026-01-01 20:00Z', '2026-01-01 22:00Z', 'castellano', 5000) on conflict do nothing`);
      await base.query(
        `insert into compras (funcion_id, usuario_id, email, nombre, codigo, estado, expira_at, subtotal, total)
         values ('${NADIE}', $1, 'x@example.com', 'X', $2, $3, now(), 5000, 5000)`,
        [usuarioId, Math.random().toString(36).slice(2, 10), estado],
      );
    };

    it('cada cuenta ve el suyo: el de mayor descuento que le corresponde', async () => {
      await pedir('post', 'admin/cupones', admin, jubilados).expect(201);
      const joven = await registrar('joven');
      const mayor = await registrar('mayor', '1950-05-05');
      expect(await miCupon(joven.token)).toMatchObject({ nombre: 'Primera compra', porcentaje: 20 });
      expect(await miCupon(mayor.token)).toMatchObject({ nombre: 'Jubilados', porcentaje: 30 });
    });

    it('el de primera compra se va al pagar una compra, y vuelve si se cancela', async () => {
      const { id, token } = await registrar('ana');
      await comprar(id, 'cancelada');
      await comprar(id, 'pendiente');
      expect(await miCupon(token)).toMatchObject({ tipo: 'primera_compra' });
      await comprar(id, 'pagada');
      expect(await miCupon(token)).toBeNull();
    });

    it('el de primera compra solo cambia el porcentaje y si está activo', async () => {
      const [{ id }] = (await pedir('get', 'admin/cupones', admin).expect(200)).body;
      const datos = { nombre: 'Primera compra', porcentaje: 25, edad_min: null, edad_max: null, activo: true };
      await pedir('put', `admin/cupones/${id}`, admin, datos).expect(200);
      await pedir('put', `admin/cupones/${id}`, admin, { ...datos, nombre: 'Otro' }).expect(400);
      await pedir('put', `admin/cupones/${id}`, admin, { ...datos, edad_min: 20 }).expect(400);
      await pedir('delete', `admin/cupones/${id}`, admin).expect(409);
      expect((await pedir('get', 'admin/cupones', admin)).body).toMatchObject([{ porcentaje: 25, tipo: 'primera_compra' }]);
    });

    it('valida las edades y el porcentaje, y registra los cambios', async () => {
      const error = async (cambios: object) =>
        (await pedir('post', 'admin/cupones', admin, { ...jubilados, ...cambios }).expect(400)).body.campo;
      expect(await error({ porcentaje: 101 })).toBe('porcentaje');
      expect(await error({ porcentaje: 0 })).toBe('porcentaje');
      expect(await error({ edad_min: null })).toBe('edad_min');
      expect(await error({ edad_min: 20.5 })).toBe('edad_min');
      expect(await error({ edad_max: 50 })).toBe('edad_max');

      const { id } = (await pedir('post', 'admin/cupones', admin, jubilados).expect(201)).body;
      await pedir('put', `admin/cupones/${id}`, admin, { ...jubilados, activo: false }).expect(200);
      await pedir('delete', `admin/cupones/${id}`, admin).expect(204);
      expect((await log()).map((r) => r.descripcion)).toEqual([
        'Creó el cupón "Jubilados"',
        'Desactivó el cupón "Jubilados"',
        'Eliminó el cupón "Jubilados"',
      ]);
    });
  });

  // ---------------------------------------------------------------- canje, 2x1 e historiales

  describe('canje de puntos y 2x1', () => {
    it('el canje apagado no se le muestra al público', async () => {
      const [{ id }] = (await pedir('get', 'recompensas').expect(200)).body;
      await pedir('put', `admin/recompensas/${id}`, admin, { costo_puntos: 0, activa: true }).expect(400);
      await pedir('put', `admin/recompensas/${id}`, admin, { costo_puntos: 3000, activa: false }).expect(200);
      expect((await pedir('get', 'recompensas')).body).toEqual([]);
      expect((await pedir('get', 'admin/recompensas', admin)).body).toMatchObject([{ costo_puntos: 3000, activa: false }]);
      expect(await log()).toMatchObject([{ accion: 'modificar', entidad: 'recompensa', descripcion: 'Modificó el canje "Entrada"' }]);
    });

    it('prende y apaga el 2x1 de un día, sin tocar los demás', async () => {
      await pedir('put', 'admin/promociones-2x1/2', admin, { activa: true }).expect(200);
      await pedir('put', 'admin/promociones-2x1/2', admin, { activa: true }).expect(200); // repetirlo no se registra
      const { body } = await pedir('get', 'promociones-2x1').expect(200);
      expect(body).toEqual([0, 1, 2, 3, 4, 5, 6].map((dia_semana) => ({ dia_semana, activa: dia_semana === 2 })));
      expect(await log()).toMatchObject([{ accion: 'activar', entidad: 'promocion', descripcion: 'Activó el 2x1 de los martes' }]);

      for (const dia of ['7', '-1']) await pedir('put', `admin/promociones-2x1/${dia}`, admin, { activa: true }).expect(404);
      await pedir('put', 'admin/promociones-2x1/lunes', admin, { activa: true }).expect(400);
      await pedir('put', 'admin/promociones-2x1/1', admin, {}).expect(400);
    });
  });

  describe('historiales de puntos y crédito', () => {
    it('cada cliente ve solo los suyos, del más nuevo al más viejo, aunque pida los de otro', async () => {
      const ana = await registrar('ana');
      const beto = await registrar('beto');
      await base.query(
        `insert into puntos_movimientos (usuario_id, tipo, puntos, descripcion, created_at) values
          ($1, 'ganado', 100, 'De Ana, viejo', now() - interval '1 day'), ($1, 'canje', -40, 'De Ana, nuevo', now()),
          ($2, 'ganado', 999, 'De Beto', now())`,
        [ana.id, beto.id],
      );
      await base.query(
        `insert into credito_movimientos (usuario_id, monto, descripcion) values ($1, 1500.50, 'De Ana'), ($2, 7, 'De Beto')`,
        [ana.id, beto.id],
      );
      const ver = async (ruta: string, token: string) =>
        (await pedir('get', `usuarios/yo/${ruta}`, token).expect(200)).body.map((m: any) => [m.descripcion, m.puntos ?? m.monto]);

      expect(await ver('puntos', ana.token)).toEqual([['De Ana, nuevo', -40], ['De Ana, viejo', 100]]);
      expect(await ver('puntos', beto.token)).toEqual([['De Beto', 999]]);
      expect(await ver('credito', ana.token)).toEqual([['De Ana', 1500.5]]);
      expect(await ver('credito', beto.token)).toEqual([['De Beto', 7]]);

      // No hay otra puerta: el id de otro en la dirección no cambia nada, ni existe una ruta con id
      expect(await ver(`puntos?usuario_id=${ana.id}`, beto.token)).toEqual([['De Beto', 999]]);
      for (const token of [beto.token, admin]) {
        await pedir('get', `usuarios/${ana.id}/puntos`, token).expect(404);
        await pedir('get', `usuarios/${ana.id}/credito`, token).expect(404);
        await pedir('get', `usuarios/${ana.id}/cupon`, token).expect(404);
      }
      expect(await ver('puntos', admin)).toEqual([]);
    });
  });

  // ---------------------------------------------------------------- migración y datos de prueba

  it('los datos de prueba dejan el candy y los beneficios listos, y se pueden cargar dos veces', async () => {
    await cargarDatos(base);
    expect(await cargarDatos(base)).toMatchObject({ productos: 8, combos: 3 });
    expect((await pedir('get', 'candy')).body.map((c: any) => [c.nombre, c.productos.length])).toEqual([
      ['Pochoclos', 3],
      ['Bebidas', 2],
      ['Golosinas', 3],
    ]);
    expect(await nombresDe('combos')).toEqual(['Combo Pareja', 'Combo Clásico', 'Combo Dulce']);
    expect(await nombresDe('admin/cupones', admin)).toEqual(['Primera compra', 'Jubilados']);
    expect((await pedir('get', 'recompensas')).body).toMatchObject([{ tipo: 'entrada', costo_puntos: 5000 }]);
    const dias = (await pedir('get', 'promociones-2x1')).body.filter((d: any) => d.activa).map((d: any) => d.dia_semana);
    expect(dias).toEqual([2, 3]);

    // El saldo de la cuenta demo es la suma de sus movimientos
    const cliente = await tokenDe('cliente');
    const { puntos, credito } = (await pedir('get', 'usuarios/yo', cliente)).body;
    const sumar = (lista: any[], campo: string) => lista.reduce((suma, m) => suma + m[campo], 0);
    expect(sumar((await pedir('get', 'usuarios/yo/puntos', cliente)).body, 'puntos')).toBe(puntos);
    expect(sumar((await pedir('get', 'usuarios/yo/credito', cliente)).body, 'monto')).toBe(credito);
  });

  it('la migración se puede deshacer y volver a aplicar', async () => {
    await base.undoLastMigration(); // la de la compra (P5e), que vino después
    await base.undoLastMigration();
    await base.runMigrations();
    expect((await pedir('get', 'promociones-2x1').expect(200)).body).toHaveLength(7);
    expect(await nombresDe('admin/cupones', admin)).toEqual(['Primera compra']); // no la duplica
  });
});
