// Cupones, canje de puntos, 2x1 y los historiales de una cuenta, tal como los devuelve la API.

export type TipoCupon = 'primera_compra' | 'rango_edad';

export interface Cupon {
  id: string;
  nombre: string;
  tipo: TipoCupon;
  porcentaje: number; // mayor a 0, hasta 100
  edad_min: number | null; // solo en cupones por rango de edad (inclusive)
  edad_max: number | null; // null = sin tope
  activo: boolean;
  created_at: string;
}

// El cupón que le corresponde hoy a una cuenta
export type CuponAplicable = Pick<Cupon, 'id' | 'nombre' | 'tipo' | 'porcentaje'>;

// GET /api/usuarios/yo/cupon. null = hoy no le corresponde ninguno
export interface MiCupon {
  cupon: CuponAplicable | null;
}

export type TipoRecompensa = 'entrada' | 'producto';

// Cuántos puntos cuesta canjear algo. Hoy solo la entrada: el costo de cada producto está en el propio producto
export interface Recompensa {
  id: string;
  nombre: string;
  tipo: TipoRecompensa;
  costo_puntos: number;
  activa: boolean;
  created_at: string;
}

// Si las funciones de ese día de la semana tienen 2x1. 0 = domingo ... 6 = sábado, como getDay() de JavaScript
export interface Promocion2x1 {
  dia_semana: number;
  activa: boolean;
}

// devolucion: vuelven los puntos de un canje cancelado · ajuste: se quitan los puntos ganados en una compra cancelada
export type TipoMovimientoPuntos = 'ganado' | 'canje' | 'devolucion' | 'ajuste';

export interface MovimientoPuntos {
  id: string;
  tipo: TipoMovimientoPuntos;
  puntos: number; // positivo si suma, negativo si se gasta
  descripcion: string;
  compra_id: string | null;
  created_at: string;
}

// Movimiento del crédito de la cuenta (no es lo mismo que los puntos)
export interface MovimientoCredito {
  id: string;
  monto: number; // positivo si se acredita (cancelación), negativo si se usa para pagar
  descripcion: string;
  compra_id: string | null;
  created_at: string;
}
