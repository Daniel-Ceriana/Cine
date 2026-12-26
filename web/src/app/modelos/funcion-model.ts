import type { AlcanceModificar, FormatoSala, Funcion, IdiomaFuncion } from '@picture-house/compartido';

// Los mismos tipos que usa la API (carpeta compartido/)
export type { AlcanceModificar, IdiomaFuncion, ResumenCancelacion } from '@picture-house/compartido';
export type FuncionConRelaciones = Funcion; // trae los datos de su película y de su sala

// Campos comunes a crear y modificar
interface FuncionParams {
  pelicula_id: string;
  formato: FormatoSala; // sirve para elegir entre las salas de ese tipo
  idioma: IdiomaFuncion;
  precio_base: number;
  con_preventa: boolean;
}

// Lo que se manda para crear: una función por cada fecha y cada hora
export interface CrearFuncionesParams extends FuncionParams {
  fechas: string[]; // 'YYYY-MM-DD'
  horas: string[]; // 'HH:mm'
}

// Lo que se manda para modificar (funcion_id va en la dirección del pedido)
export interface ModificarFuncionesParams extends FuncionParams {
  funcion_id: string;
  alcance: AlcanceModificar;
  fechas: string[]; // con alcance 'una' se usa solo la primera
  hora: string; // 'HH:mm'
}
