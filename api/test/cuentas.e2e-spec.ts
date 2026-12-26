import { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import type { Rol } from '@picture-house/compartido';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module.js';
import { CuentasInicialesService } from '../src/auth/cuentas-iniciales.service.js';
import { configurarApp } from '../src/configurar-app.js';

const ana = {
  nombre: 'Ana',
  apellido: 'Pérez',
  fecha_nacimiento: '1995-04-20',
  email: 'ana@example.com',
  password: 'una clave larga',
};

describe('Cuentas (e2e)', () => {
  let app: INestApplication<App>;
  let base: DataSource;
  let ip = 0;

  beforeAll(async () => {
    const modulo = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = modulo.createNestApplication();
    configurarApp(app);
    await app.init();
    base = app.get(DataSource);
  });

  beforeEach(async () => {
    await base.query('truncate usuarios, log_actividad cascade');
    await app.get(CuentasInicialesService).onApplicationBootstrap();
  });

  afterAll(() => app.close());

  // Cada pedido sale de una IP distinta para no chocar con el límite de intentos (que se prueba aparte)
  const post = (ruta: string, datos: object = {}, desde = `10.0.0.${++ip}`) =>
    request(app.getHttpServer()).post(`/api/auth/${ruta}`).set('cf-connecting-ip', desde).send(datos);
  const conCookie = (ruta: string, cookie: string) => post(ruta).set('Cookie', cookie);
  const get = (ruta: string, token: string) =>
    request(app.getHttpServer()).get(`/api/usuarios/${ruta}`).set('Authorization', `Bearer ${token}`);
  const cambiarRol = (id: string, rol: string, token: string) =>
    request(app.getHttpServer()).patch(`/api/usuarios/${id}/rol`).set('Authorization', `Bearer ${token}`).send({ rol });
  const cookieDe = (res: request.Response) => (res.get('Set-Cookie') ?? [''])[0].split(';')[0];
  const entrarComo = async (rol: Rol) => (await post('acceso-rapido', { rol }).expect(200)).body as { token: string; usuario: { id: string } };

  describe('registro', () => {
    it('crea un cliente, lo deja con la sesión iniciada y normaliza el email', async () => {
      const res = await post('registro', { ...ana, email: '  Ana@Example.COM ' }).expect(201);
      expect(res.body.usuario).toMatchObject({ email: 'ana@example.com', rol: 'cliente', tipo: 'normal', puntos: 0, credito: 0 });
      expect(JSON.stringify(res.body)).not.toMatch(/hash|argon2/i);
      await get('yo', res.body.token).expect(200);
    });

    it('la cookie es httpOnly, Secure, SameSite=Strict y solo para /api/auth', async () => {
      const res = await post('registro', ana).expect(201);
      const cookie = res.get('Set-Cookie')![0];
      for (const parte of ['HttpOnly', 'Secure', 'SameSite=Strict', 'Path=/api/auth']) expect(cookie).toContain(parte);
    });

    it('no acepta un email repetido, aunque cambien las mayúsculas', async () => {
      await post('registro', ana).expect(201);
      await post('registro', { ...ana, email: 'ANA@example.com' })
        .expect(409)
        .expect({ mensaje: 'Ya hay una cuenta con ese email', campo: 'email' });
    });

    it('nadie puede registrarse eligiendo su rol', async () => {
      const res = await post('registro', { ...ana, rol: 'admin' }).expect(400);
      expect(res.body.campo).toBe('rol');
    });
  });

  describe('login', () => {
    it('entra con la contraseña correcta', async () => {
      await post('registro', ana);
      await post('login', { email: 'ANA@example.com', password: ana.password }).expect(200);
    });

    it('contesta lo mismo si falla la contraseña que si no existe la cuenta', async () => {
      await post('registro', ana);
      const mala = await post('login', { email: ana.email, password: 'otra cosa' }).expect(401);
      const inexistente = await post('login', { email: 'nadie@example.com', password: 'otra cosa' }).expect(401);
      expect(mala.body).toEqual(inexistente.body);
    });

    it('corta después de 10 intentos por minuto desde la misma IP, y solo a esa IP', async () => {
      const datos = { email: 'nadie@example.com', password: 'x' };
      for (let i = 0; i < 10; i++) await post('login', datos, '99.0.0.1').expect(401);
      const res = await post('login', datos, '99.0.0.1').expect(429);
      expect(res.body.mensaje).toMatch(/demasiados pedidos/);
      await post('login', datos, '99.0.0.2').expect(401);
    });
  });

  describe('permisos', () => {
    it('sin sesión: 401', async () => {
      const servidor = app.getHttpServer();
      await request(servidor).get('/api/usuarios/yo').expect(401).expect({ mensaje: 'Tenés que iniciar sesión' });
      await request(servidor).get('/api/usuarios/personal').expect(401);
      await request(servidor).get('/api/usuarios/buscar?email=a@b.com').expect(401);
      await request(servidor).patch(`/api/usuarios/${crypto.randomUUID()}/rol`).send({ rol: 'admin' }).expect(401);
    });

    it.each<Rol>(['cliente', 'empleado_entradas', 'empleado_candy'])('rol equivocado (%s): 403', async (rol) => {
      const { token, usuario } = await entrarComo(rol);
      await get('yo', token).expect(200);
      await get('personal', token).expect(403).expect({ mensaje: 'No tenés permiso para hacer esto' });
      await get('buscar?email=a@b.com', token).expect(403);
      await cambiarRol(usuario.id, 'admin', token).expect(403);
    });

    it('token vencido, alterado o firmado con otra clave: 401', async () => {
      const { token } = await entrarComo('admin');
      const { sub, sid } = app.get(JwtService, { strict: false }).decode<{ sub: string; sid: string }>(token);
      const jwt = app.get(JwtService, { strict: false });

      await get('yo', await jwt.signAsync({ sub, sid })).expect(200); // el contenido es correcto: lo que falla es lo demás
      await get('yo', await jwt.signAsync({ sub, sid }, { expiresIn: -1 })).expect(401);
      await get('yo', await jwt.signAsync({ sub, sid }, { secret: 'otra clave distinta de la verdadera' })).expect(401);
      await get('yo', `${token.slice(0, -4)}AAAA`).expect(401);
      const sinFirma = `${Buffer.from('{"alg":"none","typ":"JWT"}').toString('base64url')}.${token.split('.')[1]}.`;
      await get('yo', sinFirma).expect(401);
    });

    it('un cambio de rol vale al instante, con el token que la persona ya tenía', async () => {
      const admin = await entrarComo('admin');
      const { body: persona } = await post('registro', ana);
      await cambiarRol(persona.usuario.id, 'admin', admin.token).expect(200);
      await get('personal', persona.token).expect(200);
      await cambiarRol(persona.usuario.id, 'cliente', admin.token).expect(200);
      await get('personal', persona.token).expect(403);
    });
  });

  describe('renovar y cerrar sesión', () => {
    it('entrega un token corto y cambia la cookie', async () => {
      const inicial = cookieDe(await post('registro', ana));
      const res = await conCookie('renovar', inicial).expect(200);
      expect(cookieDe(res)).toMatch(/^sesion=.+/);
      expect(cookieDe(res)).not.toBe(inicial);
      await get('yo', res.body.token).expect(200);
    });

    it('dos pestañas a la vez: las dos siguen, y la cookie cambia una sola vez', async () => {
      const inicial = cookieDe(await post('registro', ana));

      // Para que se crucen de verdad, otra conexión retiene la fila hasta que los dos pedidos ya llegaron a la base. Sin el
      // bloqueo de renovar(), los dos leerían el token viejo y saldrían dos cookies.
      const otra = base.createQueryRunner();
      await otra.startTransaction();
      await otra.query('select 1 from sesiones for update');
      const pedidos = Promise.all([conCookie('renovar', inicial), conCookie('renovar', inicial)]);
      await new Promise((listo) => setTimeout(listo, 300));
      await otra.commitTransaction();
      await otra.release();

      const respuestas = await pedidos;
      expect(respuestas.map((r) => r.status)).toEqual([200, 200]);
      const nuevas = respuestas.map(cookieDe).filter(Boolean);
      expect(nuevas).toHaveLength(1);
      await conCookie('renovar', nuevas[0]).expect(200);
    });

    it('un token largo viejo cierra la sesión para todos', async () => {
      const robado = cookieDe(await post('registro', ana));
      const res = await conCookie('renovar', robado).expect(200);
      // como si la renovación hubiera sido hace un minuto: ya pasó la tolerancia
      await base.query(`update sesiones set rotada_at = now() - interval '1 minute'`);

      await conCookie('renovar', robado).expect(401);
      await conCookie('renovar', cookieDe(res)).expect(401); // tampoco sirve el bueno
      await get('yo', res.body.token).expect(401); // ni el token corto que ya estaba entregado
    });

    it('una sesión vencida no se renueva', async () => {
      const cookie = cookieDe(await post('registro', ana));
      await base.query(`update sesiones set vence_at = now() - interval '1 second'`);
      await conCookie('renovar', cookie).expect(401);
    });

    it('sin cookie, o con una inventada: 401', async () => {
      await post('renovar').expect(401);
      await conCookie('renovar', 'sesion=cualquiera').expect(401);
      await conCookie('renovar', `sesion=${crypto.randomUUID()}.abc`).expect(401);
    });

    it('logout: dejan de servir la cookie y el token corto', async () => {
      const res = await post('registro', ana);
      await conCookie('logout', cookieDe(res)).expect(204);
      await conCookie('renovar', cookieDe(res)).expect(401);
      await get('yo', res.body.token).expect(401);
    });
  });

  describe('personal y roles', () => {
    it('cambia el rol y deja un renglón en el log', async () => {
      const admin = await entrarComo('admin');
      const { body: persona } = await post('registro', ana);
      await cambiarRol(persona.usuario.id, 'empleado_candy', admin.token).expect(200);
      await cambiarRol(persona.usuario.id, 'empleado_candy', admin.token).expect(200); // el mismo: no suma otro renglón

      const renglones = await base.query('select * from log_actividad');
      expect(renglones).toHaveLength(1);
      expect(renglones[0]).toMatchObject({
        usuario_id: admin.usuario.id,
        usuario_nombre: 'Admin Rápido',
        accion: 'cambiar_rol',
        entidad: 'empleado',
        entidad_id: persona.usuario.id,
        descripcion: 'Cambió el rol de Ana Pérez (an***@example.com)',
        detalle: { cambios: { rol: { antes: 'cliente', despues: 'empleado_candy' } } },
      });
    });

    it('el admin de la demo ve los emails tapados, aunque busque uno entero; el propietario los ve', async () => {
      await post('registro', ana);
      const { token } = await entrarComo('admin');
      expect((await get('buscar?email=ana@example.com', token).expect(200)).body.email).toBe('an***@example.com');
      const { body: personal } = await get('personal', token).expect(200);
      expect(personal.length).toBeGreaterThan(0);
      for (const { email } of personal) expect(email).toContain('***');
      expect((await get('yo', token).expect(200)).body.email).not.toContain('***'); // el propio, en su perfil

      const dueno = (await post('login', { email: 'dueno@example.com', password: 'clave-del-propietario' })).body.token;
      expect((await get('buscar?email=ana@example.com', dueno).expect(200)).body.email).toBe('ana@example.com');
    });

    it('nadie cambia su propio rol ni el de una cuenta demo', async () => {
      const admin = await entrarComo('admin');
      const candy = await entrarComo('empleado_candy');
      await cambiarRol(admin.usuario.id, 'cliente', admin.token).expect(400);
      await cambiarRol(candy.usuario.id, 'admin', admin.token).expect(403);
    });

    it('un rol inventado o un id mal escrito: 400', async () => {
      const { token, usuario } = await entrarComo('admin');
      await cambiarRol(usuario.id, 'jefe', token).expect(400);
      await cambiarRol('123', 'admin', token).expect(400);
    });

    it('el propietario es invisible para el admin de la demo', async () => {
      const { token } = await entrarComo('admin');
      const lista = await get('personal', token).expect(200);
      expect(lista.body.map((c: { tipo: string }) => c.tipo)).not.toContain('propietario');
      await get('buscar?email=dueno@example.com', token).expect(404);
      const [{ id }] = await base.query(`select id from usuarios where tipo = 'propietario'`);
      await cambiarRol(id, 'cliente', token).expect(404);
    });
  });

  describe('cuentas iniciales', () => {
    const datos = { email: 'dueno@example.com', password: 'clave-del-propietario' };

    it('arrancar otra vez no duplica cuentas ni cierra la sesión del propietario', async () => {
      const { body } = await post('login', datos).expect(200);
      await app.get(CuentasInicialesService).onApplicationBootstrap();
      const [{ total }] = await base.query('select count(*)::int as total from usuarios');
      expect(total).toBe(5);
      await get('yo', body.token).expect(200);
    });

    it('si alguien ya se había registrado con ese email, pierde el acceso', async () => {
      await base.query(`delete from usuarios where tipo = 'propietario'`);
      const intruso = await post('registro', { ...ana, email: datos.email }).expect(201);
      await app.get(CuentasInicialesService).onApplicationBootstrap();

      await get('yo', intruso.body.token).expect(401);
      await post('login', { email: datos.email, password: ana.password }).expect(401);
      const { body } = await post('login', datos).expect(200);
      expect(body.usuario).toMatchObject({ rol: 'admin', tipo: 'propietario' });
    });
  });
});
