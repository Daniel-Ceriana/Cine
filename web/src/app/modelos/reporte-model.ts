import type { FilaReporte } from '@picture-house/compartido';

export type { FilaReporte } from '@picture-house/compartido';

// Las filas se suman en una fila de totales (sin día)
export type TotalesReporte = Omit<FilaReporte, 'dia'>;
