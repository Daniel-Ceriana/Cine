import jsQR from 'jsqr';
import { create } from 'qrcode';
import { esCodigoCompra } from './leer-qr';

// Dibuja el QR punto por punto, como lo entregaría la cámara: 4 números (rojo, verde, azul y opacidad) por píxel
function dibujar(texto: string): [Uint8ClampedArray, number, number] {
  const { modules } = create(texto, { errorCorrectionLevel: 'M' });
  const [escala, margen] = [6, 4];
  const lado = (modules.size + margen * 2) * escala;
  const pixeles = new Uint8ClampedArray(lado * lado * 4).fill(255);
  for (let y = 0; y < lado; y++)
    for (let x = 0; x < lado; x++) {
      const [fila, columna] = [Math.floor(y / escala) - margen, Math.floor(x / escala) - margen];
      const adentro = fila >= 0 && columna >= 0 && fila < modules.size && columna < modules.size;
      if (adentro && modules.get(fila, columna)) pixeles.set([58, 21, 25], (y * lado + x) * 4); // el bordó de la entrada
    }
  return [pixeles, lado, lado];
}

describe('leer un QR', () => {
  it('el QR de la entrada, con sus colores, se lee', () => {
    expect(jsQR(...dibujar('K7Q2-9XMD'))?.data).toBe('K7Q2-9XMD');
  });

  it.each(['K7Q2-9XMD', 'TEST-0001'])('%s es un código', (texto) => expect(esCodigoCompra(texto)).toBe(true));
  it.each(['', 'K7Q29XMD', 'K7Q2-9XMDA', 'https://cine.com/K7Q2-9XMD', 'k7q2-9xmd'])('"%s" no es un código', (texto) =>
    expect(esCodigoCompra(texto)).toBe(false),
  );
});
