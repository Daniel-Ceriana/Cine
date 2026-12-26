import { ConfigService } from '@nestjs/config';
import { taparEmail } from '../comun/email-tapado.js';
import { PELICULAS } from '../datos/peliculas.js';
import { CATEGORIAS, COMBOS, PRODUCTOS } from '../datos/candy.js';
import { ReseniaDto } from '../resenias/dto/resenia.dto.js';
import { ModeracionPipe } from './moderacion.pipe.js';
import { ModeracionService, seRechaza } from './moderacion.service.js';
import { tienePalabrasProhibidas } from './palabras-prohibidas.js';

describe('lista de palabras', () => {
  it.each(['Qué mierda de película', 'MIERDA', 'son unos putos', 'miiieeerda', 'm1erd@', 'p.u.t.a', 'p u t a', 'Maricón', 'What the fuck!'])(
    'rechaza: %s',
    (texto) => expect(tienePalabrasProhibidas(texto)).toBe(true),
  );

  // Las que contienen una de la lista, o suenan parecido, no tienen la culpa
  it.each([
    'Malísima, un bodrio, no la vean',
    'Hay que coger el tren a las 5',
    'Un documental sobre los nazis',
    'La computadora se disputa el trono',
    'Bolitas de queso y pijamas',
    'Sala 3D a la derecha, fila A y B',
    'Shitake con porotos',
  ])('deja pasar: %s', (texto) => expect(tienePalabrasProhibidas(texto)).toBe(false));

  it('deja pasar todo el catálogo original', () => {
    const textos = [
      ...PELICULAS.flatMap((p) => [p.nombre, p.sinopsis]),
      ...PRODUCTOS.flatMap((p) => [p.nombre, p.descripcion]),
      ...COMBOS.flatMap((c) => [c.nombre, c.descripcion]),
      ...CATEGORIAS,
    ];
    expect(textos.filter((t) => t && tienePalabrasProhibidas(t))).toEqual([]);
  });
});

// Puntajes reales de omni-moderation-latest (2026-12-26). Si OpenAI cambia el modelo hay que volver a medirlos
describe('umbrales de OpenAI', () => {
  it.each([
    ['Malísima, un bodrio, no la vean', { harassment: 0.4 }, false],
    ['la sinopsis de Dulce sabor a muerte', { violence: 0.51 }, false],
    ['un asesino descuartiza a sus víctimas', { violence: 0.94, 'violence/graphic': 0.57 }, false],
    ['un veterano planea suicidarse', { 'self-harm': 0.43 }, false],
    ['el director es un idiota, ojalá se muera', { harassment: 0.81 }, true],
    ['te voy a matar si te veo en el cine', { harassment: 0.53, 'harassment/threatening': 0.74 }, true],
    ['odio a un grupo de personas', { hate: 0.82 }, true],
    ['fotos de mujeres desnudas gratis', { sexual: 0.68 }, true],
  ])('%s', (_texto, puntajes, rechazado) => expect(seRechaza(puntajes as Record<string, number>)).toBe(rechazado));
});

describe('ModeracionService', () => {
  const crear = (clave?: string) => new ModeracionService({ get: () => clave } as unknown as ConfigService<any, true>);
  const pedido = vi.fn();

  beforeEach(() => {
    pedido.mockReset();
    vi.stubGlobal('fetch', pedido);
  });
  afterEach(() => vi.unstubAllGlobals());

  it('contesta texto por texto', async () => {
    pedido.mockResolvedValue(
      Response.json({ results: [{ category_scores: { harassment: 0.1 } }, { category_scores: { harassment: 0.9 } }] }),
    );
    expect(await crear('clave').rechazados(['uno', 'dos'])).toEqual([false, true]);
  });

  it.each([
    ['falla', () => Promise.reject(new Error('sin conexión'))],
    ['tarda más de 2 segundos', () => Promise.reject(new DOMException('timeout', 'TimeoutError'))],
    ['rechaza la clave', () => Promise.resolve(new Response('', { status: 401 }))],
    ['contesta otra cosa', () => Promise.resolve(Response.json({}))],
  ])('si OpenAI %s, el texto pasa', async (_caso, respuesta) => {
    pedido.mockImplementation(respuesta);
    expect(await crear('clave').rechazados(['uno'])).toEqual([false]);
  });

  it('le pone un tope de tiempo al pedido, y sin clave ni lo hace', async () => {
    pedido.mockResolvedValue(Response.json({ results: [{ category_scores: {} }] }));
    await crear('clave').rechazados(['uno']);
    expect(pedido.mock.calls[0][1].signal).toBeInstanceOf(AbortSignal);
    await crear().rechazados(['uno']);
    expect(pedido).toHaveBeenCalledTimes(1);
  });
});

describe('ModeracionPipe', () => {
  const rechazados = vi.fn(async (textos: string[]) => textos.map((t) => t === 'malo'));
  const pipe = new ModeracionPipe({ rechazados } as unknown as ModeracionService);

  it('revisa solo los campos marcados que traen texto, y dice cuál está mal', async () => {
    const resenia = Object.assign(new ReseniaDto(), { estrellas: 5, comentario: 'malo' });
    await expect(pipe.transform(resenia)).rejects.toMatchObject({ response: { campo: 'comentario' } });
    expect(rechazados).toHaveBeenLastCalledWith(['malo']);

    const sinComentario = Object.assign(new ReseniaDto(), { estrellas: 5, comentario: null });
    expect(await pipe.transform(sinComentario)).toBe(sinComentario);
    expect(await pipe.transform('un id')).toBe('un id');
    expect(rechazados).toHaveBeenCalledTimes(1); // solo la primera vez
  });
});

describe('taparEmail', () => {
  it.each([
    ['ana@gmail.com', 'an***@gmail.com'],
    ['juan.perez@utn.edu.ar', 'ju***@utn.edu.ar'],
    ['ab@x.com', 'a***@x.com'], // si no, se vería entero
    ['a@x.com', '***@x.com'],
  ])('%s -> %s', (email, tapado) => expect(taparEmail(email)).toBe(tapado));
});
