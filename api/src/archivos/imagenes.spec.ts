import { nombreLegible } from './imagenes.service.js';
import { esImagenPermitida } from './tipo-imagen.js';

describe('esImagenPermitida', () => {
  it.each([
    ['JPG', Buffer.from([0xff, 0xd8, 0xff, 0xe0]), true],
    ['PNG', Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), true],
    ['WebP', Buffer.from('RIFF0000WEBPVP8 '), true],
    ['GIF', Buffer.from('GIF89a'), false],
    ['SVG', Buffer.from('<svg xmlns="http://www.w3.org/2000/svg">'), false],
    ['un archivo vacío', Buffer.alloc(0), false],
  ])('%s', (_, contenido, esperado) => {
    expect(esImagenPermitida(contenido)).toBe(esperado);
  });
});

describe('nombreLegible', () => {
  const comoLlega = (nombre: string) => Buffer.from(nombre, 'utf8').toString('latin1'); // así lo entrega Multer
  it.each([
    ['poster_dune-2.jpg', 'poster dune 2'],
    ['Película ñandú.png', 'Película ñandú'],
    ['.png', 'Imagen'],
  ])('%s -> %s', (original, esperado) => {
    expect(nombreLegible(comoLlega(original))).toBe(esperado);
  });
});
