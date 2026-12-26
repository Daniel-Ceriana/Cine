import type { FormatoSala, Sala } from '@picture-house/compartido';

// Los mismos tipos que usa la API (carpeta compartido/)
export type { FormatoSala, SalaConFunciones } from '@picture-house/compartido';
export type SalaModel = Sala;

// lo que se manda al crear/modificar (id y created_at los pone la base)
export type SalaPayload = Omit<SalaModel, 'id' | 'created_at'>;

export type TipoButaca = 'normal' | 'accesible' | 'vip';

export interface SalaModelForm {
  numero: number | null; // null = sin cargar
  nombre: string;
  formato: FormatoSala;
  activa: boolean;
}

// Fila de la tabla "butacas": hay una sola distribución, compartida por todas las salas
export interface ButacaModel {
  codigo: string; // 'A6'
  fila: string;
  bloque: 1 | 2 | 3; // 1 = izquierda, 2 = centro, 3 = derecha
  numero: number;
  tipo: TipoButaca;
}
