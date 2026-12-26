// El plano del cine, igual para todas las salas: 518 butacas. Es el mismo que dibuja la web (modelos/sala-plantilla.ts).
export interface ButacaDePrueba {
  codigo: string; // 'A6'
  fila: string;
  bloque: number; // 1 = izquierda, 2 = centro, 3 = derecha
  numero: number;
  tipo: 'normal' | 'accesible' | 'vip';
}

const rango = (desde: number, hasta: number) => Array.from({ length: hasta - desde + 1 }, (_, i) => desde + i);
const NORMALES = [rango(1, 4), rango(6, 25), rango(27, 30)];
const ACCESIBLES = [[2, 3], rango(11, 20), [28, 29]];

export const BUTACAS: ButacaDePrueba[] = 'ABCDEFGHIJLMNOPQRST'.split('').flatMap((fila) => {
  const tipo = fila === 'J' ? 'accesible' : 'RST'.includes(fila) ? 'vip' : 'normal';
  const bloques = fila === 'J' ? ACCESIBLES : NORMALES;
  return bloques.flatMap((numeros, i) =>
    numeros.map((numero) => ({ codigo: `${fila}${numero}`, fila, bloque: i + 1, numero, tipo }) as const),
  );
});
