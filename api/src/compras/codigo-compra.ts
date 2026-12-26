import { randomInt } from 'node:crypto';

// Sin 0, O, 1, I ni L: se confunden al leerlos en voz alta o escribirlos a mano
const ALFABETO = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';

// 'K7Q2-9XMD'. Hay 31^8 combinaciones (más de 850 mil millones): repetir uno es casi imposible y, si pasara, lo frena la base.
// randomInt y no Math.random(), que se puede predecir: con el código se entra al cine.
export function generarCodigo(): string {
  const letras = Array.from({ length: 8 }, () => ALFABETO[randomInt(ALFABETO.length)]).join('');
  return `${letras.slice(0, 4)}-${letras.slice(4)}`;
}

// Lo que escribe una persona ('k7q2 9xmd', 'K7Q29XMD') -> 'K7Q2-9XMD'
export function normalizarCodigo(texto: string): string {
  const limpio = texto.toUpperCase().replace(/[^A-Z0-9]/g, '');
  return `${limpio.slice(0, 4)}-${limpio.slice(4)}`;
}
