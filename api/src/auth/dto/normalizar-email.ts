import { Transform } from 'class-transformer';

// " Ana@Example.com " y "ana@example.com" son la misma cuenta: se guarda y se busca siempre en minúsculas y sin espacios.
// @Transform corre ANTES de las validaciones.
export const NormalizarEmail = () =>
  Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim().toLowerCase() : value));
