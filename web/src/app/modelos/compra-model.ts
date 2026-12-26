import type { ButacaOcupada } from '@picture-house/compartido';

// Los tipos de la compra son los mismos que usa la API (carpeta compartido/)
export type {
  ButacaOcupada,
  CalculoCompra,
  CambioButaca,
  CompraDetalle,
  EleccionCompra,
  OcupacionButaca,
  Reserva,
} from '@picture-house/compartido';

// Los estados que puede tener una compra en la base. A la pantalla de compra llegan resumidos en Reserva.estado.
export type EstadoCompra = 'pendiente' | 'pagada' | 'cancelada' | 'vencida';

// Lo que el mapa necesita saber de una butaca tomada
export type ButacaTomada = Pick<ButacaOcupada, 'codigo' | 'estado'>;
export type ButacaEstadoVista = 'libre' | 'seleccionada' | 'reservada' | 'vendida';

// Los pasos de la compra: son la última parte de la dirección (/comprar/:id/candy)
export type PasoCompra = 'butacas' | 'candy' | 'pago' | 'entrada';

// Lo que completa quien compra sin cuenta
export interface DatosComprador {
  nombre: string;
  email: string;
  mayor_declarado: boolean;
}
