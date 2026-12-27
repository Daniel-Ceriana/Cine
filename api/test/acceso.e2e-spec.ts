import { INestApplication, RequestMethod } from '@nestjs/common';
import { METHOD_METADATA, PATH_METADATA, SSE_METADATA } from '@nestjs/common/constants.js';
import { DiscoveryModule, DiscoveryService, MetadataScanner, Reflector } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import type { Rol } from '@picture-house/compartido';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module.js';
import { CuentasInicialesService } from '../src/auth/cuentas-iniciales.service.js';
import { CLAVE_PUBLICO } from '../src/auth/decoradores/publico.decorator.js';
import { CLAVE_ROLES } from '../src/auth/decoradores/roles.decorator.js';
import { CLAVE_SESION_OPCIONAL } from '../src/auth/decoradores/sesion-opcional.decorator.js';
import { configurarApp } from '../src/configurar-app.js';

// ¿Alguien puede ver o tocar datos de otra persona? Esta prueba recorre TODAS las rutas de la API, no una lista elegida a mano: se las
// pregunta a Nest. Si se agrega una ruta y no se la declara acá abajo, falla. Así, quien la agrega tiene que decidir quién la usa y
// de quién son los datos que muestra.

// De quién es lo que va en la ruta. "de Ana" = es suyo y nadie más puede usarlo; "de todos" = del catálogo.
type Parametro =
  | 'reserva de Ana'
  | 'compra de Ana'
  | 'notificación de Ana'
  | 'película de todos'
  | 'función de todos';

// Cualquiera, con o sin sesión. No pueden mostrar datos de nadie.
const PUBLICAS: Record<string, Parametro | null> = {
  'GET /salud': null,
  'GET /demo': null,
  'GET /salas': null,
  'GET /generos': null,
  'GET /peliculas': null,
  'GET /peliculas/mas-vendidas': null,
  'GET /peliculas/:id': 'película de todos',
  'GET /puntuaciones': null,
  'GET /funciones': null,
  'GET /funciones/:id': 'función de todos',
  'GET /funciones/:id/butacas': 'función de todos',
  'GET /funciones/:id/butacas/eventos': 'función de todos',
  'GET /configuracion': null,
  'GET /candy': null,
  'GET /combos': null,
  'GET /recompensas': null,
  'GET /promociones-2x1': null,
  'POST /entradas/buscar': null, // pide el código Y el email de la compra
  'POST /auth/registro': null,
  'POST /auth/login': null,
  'POST /auth/acceso-rapido': null,
  'POST /auth/renovar': null,
  'POST /auth/logout': null,
};

// Sirven sin sesión, pero si hay una se fijan de quién es
const SESION_OPCIONAL: Record<string, Parametro | null> = {
  'GET /peliculas/:id/resenias': 'película de todos',
  'POST /reservas': null,
  'POST /reservas/calculo': null,
  'GET /reservas/:id': 'reserva de Ana',
  'PUT /reservas/:id': 'reserva de Ana',
  'PUT /reservas/:id/butacas': 'reserva de Ana',
  'POST /reservas/:id/pago': 'reserva de Ana',
  'DELETE /reservas/:id': 'reserva de Ana',
};

// Con sesión, y solo lo de la propia cuenta
const PROPIAS: Record<string, Parametro | null> = {
  'GET /usuarios/yo': null,
  'GET /usuarios/yo/compras': null,
  'GET /usuarios/yo/cupon': null,
  'GET /usuarios/yo/puntos': null,
  'GET /usuarios/yo/credito': null,
  'GET /usuarios/yo/peliculas': null,
  'GET /usuarios/yo/alertas': null,
  'GET /usuarios/yo/notificaciones': null,
  'POST /usuarios/yo/compras/:id/cancelar': 'compra de Ana',
  'PUT /usuarios/yo/notificaciones/leidas': null,
  'PUT /usuarios/yo/notificaciones/:id/leida': 'notificación de Ana',
  'POST /usuarios/yo/alertas/revisar': null,
  'PUT /usuarios/yo/alertas/:peliculaId': 'película de todos',
  'DELETE /usuarios/yo/alertas/:peliculaId': 'película de todos',
  'PUT /peliculas/:id/mi-resenia': 'película de todos',
  'DELETE /peliculas/:id/mi-resenia': 'película de todos',
  'POST /reservas/:id/cuenta': 'reserva de Ana',
};

// Del personal: ven datos de otros porque es su trabajo. Lo que se controla es que no entre nadie más.
const PERSONAL: Record<string, Rol[]> = {
  'GET /validacion/entrada/:codigo': ['admin', 'empleado_entradas'],
  'POST /validacion/entrada/:codigo': ['admin', 'empleado_entradas'],
  'POST /validacion/entrada/ejemplo': ['admin', 'empleado_entradas'],
  'POST /validacion/candy/ejemplo': ['admin', 'empleado_candy'],
  'GET /validacion/candy/:codigo': ['admin', 'empleado_candy'],
  'POST /validacion/candy/:codigo': ['admin', 'empleado_candy'],
  'GET /usuarios/personal': ['admin'],
  'GET /usuarios/buscar': ['admin'],
  'PATCH /usuarios/:id/rol': ['admin'],
  // Las que empiezan con /admin no hace falta escribirlas una por una: tienen que ser solo del admin (lo controla la primera prueba)
};

const ROLES: Rol[] = ['cliente', 'empleado_entradas', 'empleado_candy', 'admin'];
const NADIE = '00000000-0000-4000-8000-000000000000';
const ELECCION = {
  productos: [],
  combos: [],
  usar_puntos: false,
  puntos_a_mano: null,
  usar_credito: false,
};

interface Ruta {
  nombre: string; // 'GET /peliculas/:id'
  metodo: 'get' | 'post' | 'put' | 'patch' | 'delete';
  camino: string; // '/peliculas/:id'
  acceso: 'publica' | 'opcional' | 'propia' | Rol[];
  quedaAbierta: boolean; // la de eventos en vivo no termina nunca de responder
}

describe('Quién puede ver y tocar qué (e2e)', () => {
  let app: INestApplication<App>;
  let base: DataSource;
  let rutas: Ruta[];
  let ip = 0;
  const tokens = {} as Record<Rol | 'ana' | 'beto', string>;
  let ana: { id: string };
  let deAna: Record<Parametro, string>;
  let marcas: string[]; // textos que solo pueden aparecer en una respuesta para Ana

  beforeAll(async () => {
    const modulo = await Test.createTestingModule({
      imports: [AppModule, DiscoveryModule],
    }).compile();
    app = modulo.createNestApplication();
    configurarApp(app);
    await app.init();
    base = app.get(DataSource);
    rutas = descubrirRutas();
  });

  beforeEach(async () => {
    await base.query(
      'truncate usuarios, log_actividad, peliculas, generos, salas, butacas, imagenes, cupones, recompensas cascade',
    );
    await base.query(
      `insert into butacas values ('A1', 'A', 1, 1, 'normal'), ('A2', 'A', 1, 2, 'normal'), ('A3', 'A', 1, 3, 'normal')`,
    );
    await app.get(CuentasInicialesService).onApplicationBootstrap();
    for (const rol of ROLES) {
      tokens[rol] = (
        await pedir('post', '/auth/acceso-rapido', undefined, { rol }).expect(200)
      ).body.token;
    }
    ana = await registrar('ana', 'Zanahoriana');
    await registrar('beto', 'Betún');
    await cargarDatosDeAna();
  });

  afterAll(() => app.close());

  // ---------------------------------------------------------------- ayudas

  // DiscoveryService (de Nest) da todos los controladores cargados. Cada decorador (@Get, @Roles, @Publico...) deja una etiqueta en la
  // clase o en el método, y Reflector las lee: es lo mismo que hacen los guards.
  function descubrirRutas(): Ruta[] {
    const reflector = app.get(Reflector);
    const lector = new MetadataScanner();
    return app
      .get(DiscoveryService)
      .getControllers()
      .flatMap(({ metatype }) => {
        const clase = metatype as new (...args: never[]) => object;
        const prototipo = clase.prototype as Record<string, () => unknown>;
        return lector.getAllMethodNames(prototipo).flatMap((nombreMetodo) => {
          const funcion = prototipo[nombreMetodo];
          const caminoMetodo = reflector.get<string | undefined>(PATH_METADATA, funcion);
          if (caminoMetodo === undefined) return []; // un método común, no una ruta
          const partes = [reflector.get<string>(PATH_METADATA, clase), caminoMetodo]
            .join('/')
            .split('/');
          const camino = `/${partes.filter(Boolean).join('/')}`;
          const verbo = RequestMethod[reflector.get<number>(METHOD_METADATA, funcion)];
          const etiqueta = <T>(clave: string) =>
            reflector.getAllAndOverride<T | undefined>(clave, [funcion, clase]);
          const acceso =
            etiqueta<Rol[]>(CLAVE_ROLES) ??
            (etiqueta<boolean>(CLAVE_PUBLICO)
              ? 'publica'
              : etiqueta<boolean>(CLAVE_SESION_OPCIONAL)
                ? 'opcional'
                : 'propia');
          return [
            {
              nombre: `${verbo} ${camino}`,
              metodo: verbo.toLowerCase() as Ruta['metodo'],
              camino,
              acceso,
              quedaAbierta: !!reflector.get<boolean | undefined>(SSE_METADATA, funcion),
            },
          ];
        });
      });
  }

  const pedir = (metodo: Ruta['metodo'], camino: string, token?: string, datos?: object) => {
    const pedido = request(app.getHttpServer())
      [metodo](`/api${camino}`)
      .set('cf-connecting-ip', `10.${6 + (ip >> 16)}.${(ip >> 8) & 255}.${ip++ & 255}`); // otra dirección cada vez: sin límite de pedidos
    if (token) pedido.set('Authorization', `Bearer ${token}`);
    return datos ? pedido.send(datos) : pedido;
  };

  async function registrar(nombre: 'ana' | 'beto', apellido: string): Promise<{ id: string }> {
    const datos = {
      nombre,
      apellido,
      fecha_nacimiento: '1990-05-10',
      email: `${nombre}@example.com`,
      password: 'una clave larga',
    };
    const { body } = await pedir('post', '/auth/registro', undefined, datos).expect(201);
    tokens[nombre] = body.token;
    return body.usuario;
  }

  // Ana tiene de todo: una compra pagada, una reserva a medio hacer, una reseña, una alerta, una notificación, puntos y crédito
  async function cargarDatosDeAna(): Promise<void> {
    const [{ id: sala }] = await base.query(
      `insert into salas (numero, nombre, formato) values (1, 'Sala 1', '2D') returning id`,
    );
    const [{ id: pelicula }] = await base.query(
      `insert into peliculas (nombre, sinopsis, imagen_url, duracion_minutos, restriccion_edad, fecha_estreno)
       values ('Dune', 'Sinopsis', '/p.jpg', 90, 0, '2026-01-01') returning id`,
    );
    const crearFuncion = async (dias: number): Promise<string> =>
      (
        await base.query(
          `insert into funciones (pelicula_id, sala_id, inicio, fin_bloqueo, idioma, precio_base)
           select $1, $2, i, i + interval '90 minutes', 'castellano', 5000
             from (select date_bin('5 minutes', now(), '2000-01-01') + make_interval(days => $3) as i) x returning id`,
          [pelicula, sala, dias],
        )
      )[0].id;
    const funcion = await crearFuncion(3);
    const comprar = async (
      codigo: string,
      estado: string,
      butaca: string,
      enFuncion: string,
    ): Promise<string> => {
      const [{ id }] = await base.query(
        `insert into compras (funcion_id, usuario_id, codigo, nombre, email, precio_entrada, subtotal, total, estado, pagada_at, expira_at)
         values ($1, $2, $3, 'ana Zanahoriana', 'ana@example.com', 5000, 5000, 5000, $4::varchar,
                 case when $4::varchar = 'pagada' then now() end, now() + interval '10 minutes') returning id`,
        [enFuncion, ana.id, codigo, estado],
      );
      await base.query(
        `insert into compra_butacas (compra_id, funcion_id, butaca_codigo, precio, estado) values ($1, $2, $3, 5000, $4)`,
        [id, enFuncion, butaca, estado === 'pagada' ? 'vendida' : 'reservada'],
      );
      return id;
    };
    await comprar('VVVV-2222', 'pagada', 'A1', await crearFuncion(-3)); // la que ya vio: por eso puede reseñar
    const compra = await comprar('WWWW-3333', 'pagada', 'A1', funcion);
    const reserva = await comprar('XXXX-4444', 'pendiente', 'A2', funcion);
    const [{ id: notificacion }] = await base.query(
      `insert into notificaciones (usuario_id, tipo, titulo, mensaje) values ($1, 'cancelacion', 'Aviso', 'Secreto para Ana') returning id`,
      [ana.id],
    );
    await base.query(
      `insert into resenias (pelicula_id, usuario_id, estrellas, comentario) values ($1, $2, 5, 'Buenísima')`,
      [pelicula, ana.id],
    );
    await base.query('insert into alertas_estreno (pelicula_id, usuario_id) values ($1, $2)', [
      pelicula,
      ana.id,
    ]);
    await base.query(
      `insert into puntos_movimientos (usuario_id, tipo, puntos, descripcion) values ($1, 'ajuste', 7777, 'Puntos de Ana')`,
      [ana.id],
    );
    await base.query(
      `insert into credito_movimientos (usuario_id, monto, descripcion) values ($1, 8888, 'Crédito de Ana')`,
      [ana.id],
    );
    await base.query('update usuarios set puntos = 7777, credito = 8888 where id = $1', [ana.id]);

    deAna = {
      'reserva de Ana': reserva,
      'compra de Ana': compra,
      'notificación de Ana': notificacion,
      'película de todos': pelicula,
      'función de todos': funcion,
    };
    marcas = [
      ana.id,
      compra,
      reserva,
      notificacion,
      'Zanahoriana',
      'ana@example.com',
      'VVVV-2222',
      'WWWW-3333',
      'XXXX-4444',
      'Secreto para Ana',
      'Puntos de Ana',
      'Crédito de Ana',
      // Con los dos puntos, como sale un número en JSON: sueltos aparecían cada tanto, por azar, dentro de un id
      ':7777',
      ':8888',
    ];
  }

  const parametroDe = (ruta: Ruta) =>
    PUBLICAS[ruta.nombre] ?? SESION_OPCIONAL[ruta.nombre] ?? PROPIAS[ruta.nombre];
  const caminoConLoDeAna = (ruta: Ruta) => {
    const parametro = parametroDe(ruta);
    return parametro ? ruta.camino.replace(/:\w+/, deAna[parametro]) : ruta.camino;
  };
  const esPrivado = (ruta: Ruta) => !!parametroDe(ruta)?.endsWith('de Ana');
  // Datos bien armados: si estuvieran mal, el pedido se rechazaría por eso y no se probaría de quién es
  const cuerpoDe = (ruta: Ruta): object | undefined =>
    ({
      'POST /reservas': { funcion_id: deAna['función de todos'], butacas: ['A3'] },
      'POST /reservas/calculo': { funcion_id: deAna['función de todos'], butacas: ['A3'] },
      'PUT /reservas/:id': ELECCION,
      'PUT /reservas/:id/butacas': { butacas: ['A3'] },
      'POST /reservas/:id/pago': { huella: 'x', nombre: 'Beto', email: 'beto@example.com' },
      'PUT /peliculas/:id/mi-resenia': { estrellas: 1, comentario: 'Pisada' },
    })[ruta.nombre];
  const buscarMarcas = (texto: string) => marcas.filter((m) => texto.includes(m));

  // Todo lo de Ana, tal como está en la base
  const fotoDeAna = async () => {
    const foto: Record<string, unknown> = {
      usuarios: await base.query('select * from usuarios where id = $1', [ana.id]),
      butacas: await base.query(
        'select b.* from compra_butacas b join compras c on c.id = b.compra_id where c.usuario_id = $1 order by b.id',
        [ana.id],
      ),
    };
    for (const tabla of [
      'compras',
      'resenias',
      'alertas_estreno',
      'notificaciones',
      'puntos_movimientos',
      'credito_movimientos',
      'sesiones',
    ]) {
      foto[tabla] = await base.query(`select * from ${tabla} where usuario_id = $1 order by id`, [
        ana.id,
      ]);
    }
    return foto;
  };

  // ---------------------------------------------------------------- pruebas

  it('toda ruta está declarada en esta prueba, con el acceso que de verdad tiene', () => {
    const nombres = (acceso: Ruta['acceso']) =>
      rutas
        .filter((r) => r.acceso === acceso)
        .map((r) => r.nombre)
        .sort();
    expect(nombres('publica')).toEqual(Object.keys(PUBLICAS).sort());
    expect(nombres('opcional')).toEqual(Object.keys(SESION_OPCIONAL).sort());
    expect(nombres('propia')).toEqual(Object.keys(PROPIAS).sort());

    const conRol = rutas.filter((r) => Array.isArray(r.acceso));
    const deAdmin = conRol.filter((r) => r.camino.startsWith('/admin/'));
    expect(deAdmin.length).toBeGreaterThan(0);
    for (const ruta of deAdmin) expect(ruta.acceso, ruta.nombre).toEqual(['admin']);
    const otras = conRol
      .filter((r) => !deAdmin.includes(r))
      .map((r) => [r.nombre, [...(r.acceso as Rol[])].sort()]);
    expect(Object.fromEntries(otras)).toEqual(PERSONAL);
    // Y ninguna de /admin quedó sin @Roles
    expect(rutas.filter((r) => r.camino.startsWith('/admin') && !conRol.includes(r))).toEqual([]);
    // Una ruta con parámetro tiene que decir de quién es
    const sinDeclarar = rutas.filter(
      (r) => !conRol.includes(r) && r.camino.includes(':') && !parametroDe(r),
    );
    expect(sinDeclarar.map((r) => r.nombre)).toEqual([]);
  });

  it('sin sesión, todo lo que no es público responde 401', async () => {
    for (const ruta of rutas.filter((r) => r.acceso !== 'publica' && r.acceso !== 'opcional')) {
      const res = await pedir(ruta.metodo, ruta.camino.replace(/:\w+/g, NADIE));
      expect(res.status, ruta.nombre).toBe(401);
    }
  });

  it('las rutas del personal rechazan a cualquier otro rol', async () => {
    for (const ruta of rutas) {
      if (!Array.isArray(ruta.acceso)) continue;
      for (const rol of ROLES.filter((r) => !ruta.acceso.includes(r))) {
        const res = await pedir(ruta.metodo, ruta.camino.replace(/:\w+/g, NADIE), tokens[rol]);
        expect(res.status, `${ruta.nombre} como ${rol}`).toBe(403);
      }
    }
  });

  it('ninguna consulta le muestra a otra persona algo de Ana', async () => {
    const consultas = rutas.filter(
      (r) => r.metodo === 'get' && !Array.isArray(r.acceso) && !r.quedaAbierta,
    );
    for (const ruta of consultas) {
      const camino = caminoConLoDeAna(ruta);
      // El admin también: por estas rutas es una persona más
      for (const quien of [undefined, 'beto', 'empleado_candy', 'admin'] as const) {
        const res = await pedir('get', camino, quien && tokens[quien]);
        const caso = `${ruta.nombre} como ${quien ?? 'visitante'}`;
        expect(buscarMarcas(res.text), caso).toEqual([]);
        const esperado = esPrivado(ruta) ? 404 : !quien && ruta.acceso === 'propia' ? 401 : 200;
        expect(res.status, caso).toBe(esperado);
      }
    }
  });

  // Si las marcas estuvieran mal puestas, la prueba de arriba pasaría siempre. Esta comprueba que a Ana sí le aparecen.
  it('a Ana sí le muestra lo suyo', async () => {
    const vistas = new Set<string>();
    for (const ruta of rutas.filter(
      (r) => r.metodo === 'get' && (r.acceso === 'propia' || esPrivado(r)),
    )) {
      const res = await pedir('get', caminoConLoDeAna(ruta), tokens.ana).expect(200);
      for (const marca of buscarMarcas(res.text)) vistas.add(marca);
    }
    // El código de una reserva sin pagar no se muestra: todavía no es una entrada
    expect(marcas.filter((m) => !vistas.has(m))).toEqual(['XXXX-4444']);
  });

  it('nada de lo que haga otra persona cambia los datos de Ana', async () => {
    const antes = await fotoDeAna();
    const acciones = rutas.filter(
      (r) => r.metodo !== 'get' && (r.acceso === 'propia' || r.acceso === 'opcional'),
    );
    for (const ruta of acciones) {
      for (const quien of [undefined, 'beto', 'admin'] as const) {
        const res = await pedir(
          ruta.metodo,
          caminoConLoDeAna(ruta),
          quien && tokens[quien],
          cuerpoDe(ruta),
        );
        const caso = `${ruta.nombre} como ${quien ?? 'visitante'}`;
        expect(buscarMarcas(res.text), caso).toEqual([]);
        // 404 y no 403: ni siquiera se confirma que eso existe
        if (esPrivado(ruta))
          expect(res.status, caso).toBe(!quien && ruta.acceso === 'propia' ? 401 : 404);
        expect(res.status, caso).not.toBe(400); // el pedido estaba bien armado
        expect(res.status, caso).toBeLessThan(500);
      }
    }
    expect(await fotoDeAna()).toEqual(antes);
  });

  it('esas mismas acciones, hechas por Ana, sí funcionan', async () => {
    const hacer = (nombre: string) => {
      const ruta = rutas.find((r) => r.nombre === nombre)!;
      return pedir(ruta.metodo, caminoConLoDeAna(ruta), tokens.ana, cuerpoDe(ruta));
    };
    for (const nombre of [
      'PUT /usuarios/yo/notificaciones/:id/leida',
      'PUT /peliculas/:id/mi-resenia',
      'PUT /reservas/:id',
      'PUT /reservas/:id/butacas',
      'DELETE /reservas/:id',
      'POST /usuarios/yo/compras/:id/cancelar',
    ]) {
      const res = await hacer(nombre);
      expect(res.status, `${nombre}: ${res.text}`).toBeLessThan(300);
    }
  });

  it('para recuperar una entrada hacen falta el código y el email de esa compra', async () => {
    const buscar = (codigo: string, email: string) =>
      pedir('post', '/entradas/buscar', tokens.beto, { codigo, email });
    await buscar('WWWW-3333', 'beto@example.com').expect(404);
    await buscar('WWWW-9999', 'ana@example.com').expect(404);
  });
});
