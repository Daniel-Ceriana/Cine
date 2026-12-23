import { Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { DataSource, LessThan, Repository } from 'typeorm';
import { Usuario } from '../usuarios/usuario.entity.js';
import { Sesion } from './sesion.entity.js';
import type { UsuarioSesion } from './usuario-sesion.js';

export const DURACION_TOKEN_CORTO_S = 10 * 60; // 10 minutos
export const DURACION_SESION_MS = 7 * 24 * 60 * 60 * 1000; // 7 días sin usar la app
export const TOLERANCIA_ROTACION_MS = 30 * 1000;

// Lo que va firmado dentro del token corto. Se puede leer (no está cifrado), pero no cambiar sin romper la firma.
interface ContenidoToken {
  sub: string; // "subject": el id del usuario (nombre estándar de JWT)
  sid: string; // el id de la sesión
}

export interface SesionAbierta {
  token: string; // el corto
  tokenLargo: string | null; // null = la cookie que ya tiene el navegador sigue sirviendo
  usuario: Usuario;
}

// Dos tokens, cada uno con su trabajo:
//  * CORTO (JWT, 10 min): va en cada pedido y vive solo en la memoria de la pestaña. Si lo roban, sirve un rato.
//  * LARGO (7 días): una clave al azar en una cookie httpOnly. Solo sirve para pedir otro corto, y se cambia en cada uso.
//
// El largo es "<id de la sesión>.<secreto>": el id encuentra la fila y el secreto prueba que es el dueño.
@Injectable()
export class SesionesService {
  constructor(
    @InjectRepository(Sesion) private readonly repositorio: Repository<Sesion>,
    private readonly dataSource: DataSource,
    private readonly jwt: JwtService,
  ) {}

  // Después de registrarse o de ingresar
  async abrir(usuario: Usuario): Promise<SesionAbierta> {
    // Limpieza de paso: así no hace falta una tarea programada (en Render el servidor se duerme)
    await this.repositorio.delete({ usuarioId: usuario.id, venceAt: LessThan(new Date()) });

    const secreto = nuevoSecreto();
    const sesion = await this.repositorio.save(
      this.repositorio.create({
        usuarioId: usuario.id,
        tokenHash: hashDe(secreto),
        tokenAnteriorHash: null,
        rotadaAt: new Date(),
        venceAt: nuevoVencimiento(),
      }),
    );
    return { token: await this.firmar(sesion), tokenLargo: `${sesion.id}.${secreto}`, usuario };
  }

  // ROTACIÓN: cada renovación entrega un token largo nuevo y el anterior deja de servir. Devuelve null si no se puede
  // renovar (hay que volver a ingresar). Según el secreto que llega:
  //
  //   1. Es el actual            -> se cambia por uno nuevo.
  //   2. Es el que se acaba de
  //      cambiar (menos de 30 s) -> dos pestañas renovaron a la vez y esta llegó segunda. Se le da un token corto, sin
  //                                 tocar la cookie: el navegador ya guardó la nueva, que es compartida entre pestañas.
  //   3. Cualquier otro          -> alguien usa un token ya reemplazado: hay dos copias dando vueltas y una es robada.
  //                                 No se puede saber cuál, así que se cierra la sesión para las dos.
  async renovar(tokenLargo: string | undefined): Promise<SesionAbierta | null> {
    const partes = separar(tokenLargo);
    if (!partes) return null;

    return this.dataSource.transaction(async (manager) => {
      const sesiones = manager.getRepository(Sesion);
      // "for update": bloquea la fila hasta terminar. Si llegan dos renovaciones juntas, la segunda espera y lee el
      // resultado de la primera; sin esto, las dos verían el token viejo y cada una crearía el suyo.
      const sesion = await sesiones.findOne({ where: { id: partes.id }, lock: { mode: 'pessimistic_write' } });
      if (!sesion) return null;

      const ahora = new Date();
      const hash = hashDe(partes.secreto);
      const esActual = iguales(hash, sesion.tokenHash);
      const esElRecienCambiado =
        sesion.tokenAnteriorHash !== null &&
        iguales(hash, sesion.tokenAnteriorHash) &&
        ahora.getTime() - sesion.rotadaAt.getTime() <= TOLERANCIA_ROTACION_MS;

      if (sesion.venceAt <= ahora || (!esActual && !esElRecienCambiado)) {
        // Se devuelve null en vez de lanzar un error: un error desharía la transacción y con ella este borrado
        await sesiones.delete(sesion.id);
        return null;
      }

      const usuario = await manager.getRepository(Usuario).findOneByOrFail({ id: sesion.usuarioId });
      if (esElRecienCambiado) return { token: await this.firmar(sesion), tokenLargo: null, usuario };

      const secreto = nuevoSecreto();
      sesion.tokenAnteriorHash = sesion.tokenHash;
      sesion.tokenHash = hashDe(secreto);
      sesion.rotadaAt = ahora;
      sesion.venceAt = nuevoVencimiento(); // los 7 días se cuentan desde el último uso
      await sesiones.save(sesion);
      return { token: await this.firmar(sesion), tokenLargo: `${sesion.id}.${secreto}`, usuario };
    });
  }

  // Cerrar sesión: sin la fila no valen ni la cookie ni el token corto (el guard busca la sesión en cada pedido).
  // Con el anterior también se puede: cerrar de más no le abre la puerta a nadie.
  async cerrar(tokenLargo: string | undefined): Promise<void> {
    const partes = separar(tokenLargo);
    if (!partes) return;
    const hash = hashDe(partes.secreto);
    await this.repositorio.delete([
      { id: partes.id, tokenHash: hash },
      { id: partes.id, tokenAnteriorHash: hash },
    ]);
  }

  // Lo usa SesionGuard. El token dice quién sos; el nombre y el rol se leen de la base en cada pedido, así un cambio de
  // rol o un cierre de sesión valen al instante. null = token vencido, alterado, o sesión que ya no existe.
  async usuarioDelToken(token: string): Promise<UsuarioSesion | null> {
    let contenido: ContenidoToken;
    try {
      contenido = await this.jwt.verifyAsync<ContenidoToken>(token); // controla la firma y el vencimiento
    } catch {
      return null;
    }

    const sesion = await this.repositorio.findOne({
      where: { id: contenido.sid, usuarioId: contenido.sub },
      relations: { usuario: true },
    });
    if (!sesion || sesion.venceAt <= new Date()) return null;

    const { id, nombre, apellido, rol, tipo } = sesion.usuario;
    return { id, nombre: `${nombre} ${apellido}`, rol, tipo, sesionId: sesion.id };
  }

  private firmar(sesion: Sesion): Promise<string> {
    const contenido: ContenidoToken = { sub: sesion.usuarioId, sid: sesion.id };
    return this.jwt.signAsync(contenido); // la clave y la duración están en auth.module.ts
  }
}

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;

function separar(tokenLargo: string | undefined): { id: string; secreto: string } | null {
  const [id, secreto, ...resto] = tokenLargo?.split('.') ?? [];
  return id && secreto && resto.length === 0 && UUID.test(id) ? { id, secreto } : null;
}

// 32 bytes al azar: imposible de adivinar
const nuevoSecreto = () => randomBytes(32).toString('base64url');

const nuevoVencimiento = () => new Date(Date.now() + DURACION_SESION_MS);

// SHA-256 alcanza (y es instantáneo) porque el secreto ya es al azar. Argon2 hace falta para las contraseñas, que las
// inventan personas y se pueden adivinar probando.
const hashDe = (secreto: string) => createHash('sha256').update(secreto).digest('hex');

// Compara sin cortar en la primera letra distinta, para que el tiempo no dé pistas
const iguales = (a: string, b: string) => timingSafeEqual(Buffer.from(a), Buffer.from(b));
