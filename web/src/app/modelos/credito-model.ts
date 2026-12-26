// Movimiento del crédito de la cuenta (no es lo mismo que los puntos)
export interface MovimientoCredito {
  id: string;
  usuario_id: string;
  monto: number; // positivo si se acredita (cancelación), negativo si se usa para pagar
  descripcion: string;
  compra_id: string | null;
  created_at: string;
}

// Un valor de la tabla configuracion (los que el admin puede cambiar)
export type { ValorConfiguracion as ConfiguracionModel } from '@picture-house/compartido';
