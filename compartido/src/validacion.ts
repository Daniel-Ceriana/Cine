import type { FormatoSala, IdiomaFuncion, TipoButaca } from './catalogo.js';

// Una compra tiene un solo código, que sirve en dos sectores: la puerta y el candy. Cada uno lo usa una sola vez, y usarlo en uno
// no lo gasta en el otro.
export type SeccionValidacion = 'entrada' | 'candy';

// Lo que ve quien atiende al consultar un código
export interface ResultadoCodigo {
  puede_validar: boolean;
  motivo: string | null; // por qué no se puede (null si se puede)
  compra: CompraValidacion | null; // null = no existe ese código
}

// Un código para probar la pantalla en la demo. null = no se pudo armar ninguno (por ejemplo, con todas las salas ocupadas)
export interface CodigoEjemplo {
  codigo: string | null;
}

export interface CompraValidacion {
  codigo: string;
  comprador: string | null; // null si es una reserva sin pagar
  pelicula: string;
  restriccion_edad: number;
  inicio: string;
  sala_numero: number;
  formato: FormatoSala;
  idioma: IdiomaFuncion;
  butacas: { codigo: string; tipo: TipoButaca }[];
  productos: { nombre: string; cantidad: number }[]; // lo que hay que entregar: incluye lo que vino en un combo
  combos: { nombre: string; cantidad: number }[];
}
