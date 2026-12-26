// Qué imagen es, mirando los primeros bytes del archivo (su "firma"). El nombre y el tipo que manda el navegador no sirven
// como control: cualquiera puede llamar foto.jpg a otra cosa.
export function esImagenPermitida(contenido: Buffer): boolean {
  const empieza = (...bytes: number[]) => bytes.every((b, i) => contenido[i] === b);
  const jpg = empieza(0xff, 0xd8, 0xff);
  const png = empieza(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a);
  const webp = contenido.toString('latin1', 0, 4) === 'RIFF' && contenido.toString('latin1', 8, 12) === 'WEBP';
  return jpg || png || webp;
}
