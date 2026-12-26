import { Transform } from 'class-transformer';
import { ValidateBy } from 'class-validator';
import { esFechaReal } from './fechas-ar.js';

// Decoradores propios que usan los DTO de varios módulos

// "  Dune " -> "Dune", antes de validar el largo
export const SinEspaciosAlrededor = () =>
  Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value));

// 'YYYY-MM-DD' que exista en el calendario. Con `each`, revisa cada elemento de una lista
export const EsFecha = (message: string, each = false) =>
  ValidateBy(
    { name: 'esFecha', validator: { validate: (v: unknown) => typeof v === 'string' && esFechaReal(v) } },
    { message, each },
  );

// 'HH:mm', en múltiplos de 5 minutos
export const HORA = /^([01]\d|2[0-3]):[0-5][05]$/;
