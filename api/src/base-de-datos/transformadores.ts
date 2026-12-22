import type { ValueTransformer } from 'typeorm';

// Postgres devuelve las columnas numeric (los importes) como TEXTO, por ejemplo "1000.00": así no pierde precisión
// con números enormes. Nuestros importes llegan a 9.999.999.999,99 y entran sin problema en un number de JS, así que
// se convierten al leer. Uso: @Column({ type: 'numeric', precision: 12, scale: 2, transformer: numerico })
export const numerico: ValueTransformer = {
  to: (valor: number | null | undefined) => valor, // al guardar, pg acepta el número tal cual
  from: (valor: string | null) => (valor === null ? null : Number(valor)),
};
