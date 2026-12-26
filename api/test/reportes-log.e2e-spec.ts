import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { FilaReporte, RenglonLog, Rol } from '@picture-house/compartido';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module.js';
import { CuentasInicialesService } from '../src/auth/cuentas-iniciales.service.js';
import { configurarApp } from '../src/configurar-app.js';

// Fechas fijas y pasadas: los resultados no dependen de cuándo se corren. 2026-03-02 fue lunes.
const MARZO = 'desde=2026-03-01&hasta=2026-03-31';

interface DatosCompra {
  pagada: string | null; // en hora argentina
  cancelada?: string;
  butacas: string[];
  conPuntos?: number; // cuántas de esas butacas
  total: number;
  candy?: number;
  candyDescuento?: number;
  credito?: number;
  descuento2x1?: number;
  funcion?: string;
}

describe('Reportes y log (e2e)', () => {
  let app: INestApplication<App>;
  let base: DataSource;
  let sala: string;
  let dune: string;
  let lunes20: string; // función de Dune del lunes 2 de marzo a las 20:00
  const tokens = {} as Record<Rol, string>;
  let ip = 0;
  let codigos = 0;

  beforeAll(async () => {
    const modulo = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = modulo.createNestApplication();
    configurarApp(app);
    await app.init();
    base = app.get(DataSource);
  });

  beforeEach(async () => {
    await base.query(
      'truncate usuarios, log_actividad, peliculas, generos, salas, butacas, imagenes, cupones, recompensas cascade',
    );
    await base.query(
      `insert into butacas values ('A1', 'A', 1, 1, 'normal'), ('A2', 'A', 1, 2, 'normal'), ('A3', 'A', 1, 3, 'normal'),
         ('V1', 'V', 2, 1, 'vip')`,
    );
    await app.get(CuentasInicialesService).onApplicationBootstrap();
    for (const rol of ['admin', 'cliente'] as const) {
      const res = await request(app.getHttpServer())
        .post('/api/auth/acceso-rapido')
        .set('cf-connecting-ip', `10.5.0.${ip++ & 255}`)
        .send({ rol });
      tokens[rol] = res.body.token;
    }
    [{ id: sala }] = await base.query(
      `insert into salas (numero, nombre, formato) values (1, 'Sala 1', '2D') returning id`,
    );
    dune = await crearPelicula('Dune');
    lunes20 = await crearFuncion(dune, '2026-03-02 20:00');
  });

  afterAll(() => app.close());

  // ---------------------------------------------------------------- ayudas

  const ver = (ruta: string, token = tokens.admin) =>
    request(app.getHttpServer()).get(`/api/admin/${ruta}`).set('Authorization', `Bearer ${token}`);
  const crearPelicula = async (nombre: string): Promise<string> =>
    (
      await base.query(
        `insert into peliculas (nombre, sinopsis, imagen_url, duracion_minutos, restriccion_edad, fecha_estreno)
         values ($1, 'Sinopsis', '/p.jpg', 90, 0, '2026-01-01') returning id`,
        [nombre],
      )
    )[0].id;
  const crearFuncion = async (pelicula: string, inicio: string, activa = true): Promise<string> =>
    (
      await base.query(
        `insert into funciones (pelicula_id, sala_id, inicio, fin_bloqueo, idioma, precio_base, activa)
         values ($1, $2, $3::timestamptz, $3::timestamptz + interval '90 minutes', 'castellano', 5000, $4) returning id`,
        [pelicula, sala, `${inicio}-03`, activa],
      )
    )[0].id;
  // Directo en la base: así se elige el día en que se pagó
  const comprar = async (datos: DatosCompra): Promise<string> => {
    const { pagada, cancelada, butacas, total, funcion = lunes20 } = datos;
    const estado = cancelada ? 'cancelada' : pagada ? 'pagada' : 'pendiente';
    const [{ id }] = await base.query(
      `insert into compras (funcion_id, codigo, nombre, email, precio_entrada, subtotal, total, candy_subtotal, candy_descuento,
         credito_usado, descuento_2x1, estado, pagada_at, cancelada_at, expira_at)
       values ($1, $2, 'Vera', 'vera@example.com', 5000, $3, $3, $4, $5, $6, $7, $8, $9, $10, now()) returning id`,
      [
        funcion,
        `CCCC-${2222 + codigos++}`,
        total,
        datos.candy ?? 0,
        datos.candyDescuento ?? 0,
        datos.credito ?? 0,
        datos.descuento2x1 ?? 0,
        estado,
        pagada && `${pagada}-03`,
        cancelada ? `${cancelada}-03` : null,
      ],
    );
    const estadoButaca = cancelada ? 'liberada' : pagada ? 'vendida' : 'reservada';
    for (const [i, butaca] of butacas.entries()) {
      await base.query(
        `insert into compra_butacas (compra_id, funcion_id, butaca_codigo, precio, con_puntos, estado) values ($1, $2, $3, 0, $4, $5)`,
        [id, funcion, butaca, i < (datos.conPuntos ?? 0), estadoButaca],
      );
    }
    return id;
  };

  // ---------------------------------------------------------------- facturación

  describe('facturación', () => {
    const facturacion = async (periodo = MARZO): Promise<FilaReporte[]> =>
      (await ver(`reportes/facturacion?${periodo}`).expect(200)).body;

    it('suma las ventas del día sin contar dos veces una compra con varias butacas', async () => {
      await comprar({
        pagada: '2026-03-02 10:00',
        butacas: ['A1', 'A2'],
        total: 17_000,
        candy: 8000,
        candyDescuento: 1000,
        credito: 2000,
      });
      await comprar({ pagada: '2026-03-02 11:00', butacas: ['V1'], total: 1500, conPuntos: 1 });
      expect(await facturacion()).toEqual([
        {
          dia: '2026-03-02',
          compras: 2,
          entradas: 3,
          entradas_con_puntos: 1,
          entradas_2x1: 0,
          ventas_entradas: 11_500,
          ventas_candy: 7000,
          ventas_total: 18_500,
          credito_usado: 2000,
          cobrado_dinero: 16_500,
          canceladas: 0,
          entradas_canceladas: 0,
          cancelado: 0,
          neto: 18_500,
        },
      ]);
    });

    it('las gratis del 2x1 cuentan como entradas y se informan aparte', async () => {
      await comprar({
        pagada: '2026-03-03 10:00',
        butacas: ['A1', 'A2', 'A3', 'V1'],
        total: 11_500,
        descuento2x1: 10_000,
      });
      expect(await facturacion()).toMatchObject([
        { entradas: 4, entradas_2x1: 2, ventas_entradas: 11_500 },
      ]);
    });

    it('la venta cuenta el día en que se pagó y la cancelación, el día en que se hizo', async () => {
      await comprar({
        pagada: '2026-03-02 10:00',
        cancelada: '2026-03-05 09:00',
        butacas: ['A1', 'A2'],
        total: 10_000,
      });
      expect(await facturacion()).toMatchObject([
        { dia: '2026-03-02', compras: 1, entradas: 2, canceladas: 0, neto: 10_000 },
        {
          dia: '2026-03-05',
          compras: 0,
          entradas: 0,
          canceladas: 1,
          entradas_canceladas: 2,
          cancelado: 10_000,
          neto: -10_000,
        },
      ]);
      // Un período que incluye solo la cancelación no trae el día de la venta
      expect((await facturacion('desde=2026-03-05&hasta=2026-03-05')).map((f) => f.dia)).toEqual([
        '2026-03-05',
      ]);
    });

    it('el día es el de Argentina, y los dos extremos entran completos', async () => {
      await comprar({ pagada: '2026-03-31 23:30', butacas: ['A1'], total: 5000 }); // en UTC ya es 1 de abril
      await comprar({ pagada: '2026-03-01 00:00', butacas: ['A2'], total: 5000 });
      await comprar({ pagada: '2026-04-01 00:00', butacas: ['A3'], total: 5000 });
      expect((await facturacion()).map((f) => f.dia)).toEqual(['2026-03-01', '2026-03-31']);
    });

    it('lo que no se pagó no cuenta', async () => {
      await comprar({ pagada: null, butacas: ['A1'], total: 5000 });
      expect(await facturacion()).toEqual([]);
    });

    it('rechaza un período mal armado', async () => {
      await ver('reportes/facturacion?desde=2026-03-31&hasta=2026-03-01').expect(400);
      await ver('reportes/facturacion?desde=2026-02-30&hasta=2026-03-01').expect(400);
      await ver('reportes/facturacion').expect(400);
    });
  });

  // ---------------------------------------------------------------- gráficos

  it('rankings: por el día de la función, sin canceladas ni lo que vino en un combo', async () => {
    const alien = await crearPelicula('Alien');
    const deAlien = await crearFuncion(alien, '2026-03-03 20:00');
    const deAbril = await crearFuncion(alien, '2026-04-01 20:00');
    const compra = await comprar({ pagada: '2026-02-20 10:00', butacas: ['A1'], total: 5000 });
    await comprar({
      pagada: '2026-02-20 10:00',
      butacas: ['A1', 'A2'],
      total: 10_000,
      funcion: deAlien,
    });
    await comprar({
      pagada: '2026-03-01 10:00',
      butacas: ['A1', 'A2'],
      total: 10_000,
      funcion: deAbril,
    });
    await comprar({
      pagada: '2026-03-01 10:00',
      cancelada: '2026-03-01 11:00',
      butacas: ['A2', 'A3', 'V1'],
      total: 5000,
    });
    await base.query(
      `insert into compra_items (compra_id, nombre, combo_nombre, cantidad)
       values ($1, 'Gaseosa', null, 2), ($1, 'Agua', null, 2), ($1, 'Nachos', null, 3), ($1, 'Gaseosa', 'Combo dúo', 9)`,
      [compra],
    );
    await base.query(
      `insert into compra_combos (compra_id, nombre, cantidad, precio_unitario) values ($1, 'Combo dúo', 1, 100)`,
      [compra],
    );

    expect((await ver(`reportes/rankings?${MARZO}`).expect(200)).body).toEqual({
      peliculas: [
        { nombre: 'Alien', cantidad: 2 },
        { nombre: 'Dune', cantidad: 1 },
      ],
      productos: [
        { nombre: 'Nachos', cantidad: 3 },
        { nombre: 'Agua', cantidad: 2 }, // empatados: por nombre
        { nombre: 'Gaseosa', cantidad: 2 },
      ],
      combos: [{ nombre: 'Combo dúo', cantidad: 1 }],
    });
  });

  it('ocupación: junta las funciones del mismo día y hora, y una sala vacía también cuenta', async () => {
    await crearFuncion(dune, '2026-03-09 20:30'); // otro lunes a las 20, sin ventas
    await crearFuncion(dune, '2026-03-08 23:00'); // domingo; en UTC ya es lunes
    await crearFuncion(dune, '2026-03-10 20:00', false); // cancelada
    await comprar({ pagada: '2026-03-01 10:00', butacas: ['A1', 'A2'], total: 10_000 });
    await comprar({
      pagada: '2026-03-01 10:00',
      cancelada: '2026-03-01 11:00',
      butacas: ['A3'],
      total: 5000,
    });
    expect((await ver(`reportes/ocupacion?${MARZO}`).expect(200)).body).toEqual([
      { dia_semana: 1, hora: 20, funciones: 2, vendidas: 2, capacidad: 8 },
      { dia_semana: 7, hora: 23, funciones: 1, vendidas: 0, capacidad: 4 },
    ]);
  });

  it('ocupación: no cuenta las funciones que todavía no empezaron', async () => {
    await base.query(
      `update funciones set inicio = date_bin('5 minutes', now(), '2000-01-01') + interval '1 day', fin_bloqueo = now() + interval '2 days'`,
    );
    expect(
      (await ver('reportes/ocupacion?desde=2026-01-01&hasta=2099-12-31').expect(200)).body,
    ).toEqual([]);
  });

  // ---------------------------------------------------------------- log

  describe('log', () => {
    let ana: string;

    beforeEach(async () => {
      [{ id: ana }] = await base.query(`select id from usuarios where rol = 'empleado_candy'`);
      await base.query(
        `insert into log_actividad (created_at, usuario_id, usuario_nombre, usuario_rol, accion, entidad, descripcion)
         values ('2026-03-01 00:00-03', $1, 'Ana Vieja', 'empleado_candy', 'crear', 'sala', 'uno'),
                ('2026-03-02 12:00-03', $1, 'Ana Nueva', 'admin', 'crear', 'pelicula', 'dos'),
                ('2026-03-31 23:59-03', null, 'Cuenta Borrada', 'admin', 'eliminar', 'sala', 'tres'),
                ('2026-04-01 00:00-03', $1, 'Ana Nueva', 'admin', 'crear', 'sala', 'abril')`,
        [ana],
      );
    });

    const buscar = async (filtros = ''): Promise<string[]> =>
      (await ver(`log?${MARZO}${filtros}`).expect(200)).body.map((r: RenglonLog) => r.descripcion);

    it('trae el período completo, de lo más nuevo a lo más viejo, y filtra', async () => {
      expect(await buscar()).toEqual(['tres', 'dos', 'uno']);
      expect(await buscar('&accion=crear')).toEqual(['dos', 'uno']);
      expect(await buscar('&entidad=sala')).toEqual(['tres', 'uno']);
      expect(await buscar(`&usuario_id=${ana}&entidad=sala&accion=crear`)).toEqual(['uno']);
      expect(await buscar('&accion=no-existe')).toEqual([]);
    });

    it('va de a páginas', async () => {
      expect(await buscar('&cantidad=2')).toEqual(['tres', 'dos']);
      expect(await buscar('&cantidad=2&saltear=2')).toEqual(['uno']);
      await ver(`log?${MARZO}&cantidad=5000`).expect(400);
      await ver(`log?${MARZO}&saltear=-1`).expect(400);
      await ver(`log?${MARZO}&usuario_id=ana`).expect(400);
    });

    it('en el filtro, cada cuenta aparece una vez, con sus últimos datos y sin las borradas', async () => {
      const { body } = await ver('log/usuarios').expect(200);
      expect(body).toEqual([
        { usuario_id: ana, usuario_nombre: 'Ana Nueva', usuario_rol: 'admin' },
      ]);
    });
  });
});
