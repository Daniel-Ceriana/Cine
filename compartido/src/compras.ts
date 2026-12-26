import type { CuponAplicable } from './beneficios.js';
import type { FormatoSala, IdiomaFuncion } from './catalogo.js';

// La compra: el mapa de butacas, la reserva mientras se elige y se paga, y la compra ya hecha.

// ---------------------------------------------------------------- mapa

// Lo único que ve el público de una butaca ocupada: sin datos de quien la compró
export interface ButacaOcupada {
  codigo: string; // 'A6'
  estado: 'reservada' | 'vendida';
  // Cuánto falta para que venza la reserva (null si está vendida). Van segundos y no una hora porque el reloj de quien mira
  // puede estar mal. Al llegar a 0 la butaca está libre: el servidor no vuelve a avisar.
  segundos: number | null;
}

// Lo que avisa el servidor por el mapa en vivo (SSE, evento 'butacas')
export type CambioButaca = ButacaOcupada | { codigo: string; estado: 'libre'; segundos: null };

// ---------------------------------------------------------------- lo que se elige

export interface ProductoElegido {
  producto_id: string;
  cantidad: number;
}

export interface ComboElegido {
  combo_id: string;
  cantidad: number;
}

// Todo lo que se elige además de las butacas. Sin precios: los pone siempre el servidor
export interface EleccionCompra {
  productos: ProductoElegido[];
  combos: ComboElegido[];
  usar_puntos: boolean;
  // Qué se paga con puntos. null = lo elige el servidor (la combinación que deja el total más bajo)
  puntos_a_mano: { entradas: number; productos: ProductoElegido[] } | null;
  usar_credito: boolean;
}

// ---------------------------------------------------------------- la cuenta

export type BeneficioCompra = '2x1' | 'cupon';

export interface CalculoCompra {
  productos: {
    producto_id: string;
    nombre: string;
    cantidad: number;
    precio: number;
    costo_puntos: number | null; // null = no se puede canjear
    con_puntos: number; // cuántas unidades se pagan con puntos
  }[];
  combos: { combo_id: string; nombre: string; cantidad: number; precio: number }[];

  precio_entrada: number; // el vigente: de preventa o normal
  costo_entrada_puntos: number | null; // null = el canje está desactivado
  butacas_vip: number;

  entradas: number; // todas, sin descuentos
  recargo_vip: number;
  candy: number;
  hay_2x1: boolean; // si la función tiene 2x1, aunque no se haya aplicado
  beneficio: BeneficioCompra | null; // el que se aplicó
  descartado: BeneficioCompra | null; // el otro, si también le correspondía: para explicar por qué
  entradas_gratis: number;
  descuento_2x1: number;
  valor_compra: number; // hasta acá, lo que vale la compra; lo que sigue es con qué se paga

  entradas_con_puntos: number;
  puntos_usados: number;
  cubierto_con_puntos: number; // en pesos
  cupon: CuponAplicable | null; // el que le corresponde a la cuenta, se haya aplicado o no
  descuento_cupon: number;
  total: number;
  credito_usado: number;
  a_pagar: number;
  puntos_ganados: number;

  saldo: { puntos: number; credito: number } | null; // null = sin cuenta
  // Lo que se cubriría con "Usar mis puntos" (null = no alcanzan para nada, o sin cuenta)
  sugerencia_puntos: { puntos: number; entradas: number; productos: ProductoElegido[] } | null;

  avisos: string[]; // lo que hubo que cambiar de lo elegido (por ejemplo, un producto que se dejó de vender)
  // Resume todo lo de arriba en un código. Se manda al pagar: si algo cambió desde que se vio, no se cobra
  huella: string;
}

// ---------------------------------------------------------------- la reserva

export interface Reserva {
  // Es el secreto que da acceso a la reserva: quien compra sin cuenta no tiene otra credencial
  id: string;
  funcion_id: string;
  // vencida: se puede volver a reservar sin perder lo elegido, si las butacas siguen libres
  estado: 'vigente' | 'vencida' | 'pagada' | 'cancelada';
  segundos: number; // lo que falta para que venza (0 si no está vigente)
  butacas: string[];
  con_cuenta: boolean;
  eleccion: EleccionCompra;
  calculo: CalculoCompra | null; // null si ya se pagó o se canceló
  compra: CompraDetalle | null; // solo si ya se pagó
}

// ---------------------------------------------------------------- la compra hecha

// Con el nombre y el precio del momento de comprar. Lo que se pagó con puntos va en otro renglón que lo que se pagó en dinero.
export interface CompraItem {
  nombre: string;
  cantidad: number;
  precio_unitario: number;
  puntos_unitarios: number;
  combo_nombre: string | null; // si vino dentro de un combo (ya está en el precio del combo)
}

export interface CompraDetalle {
  id: string;
  codigo: string; // 'K7Q2-9XMD': lo que lleva el QR, y lo que el empleado puede escribir a mano
  estado: 'pagada' | 'cancelada';
  nombre: string;
  email: string;
  subtotal: number; // lo que se pagaba en dinero, antes de los descuentos
  descuento_2x1: number;
  descuento: number; // el del cupón
  total: number;
  cupon_nombre: string | null;
  cupon_porcentaje: number | null;
  puntos_usados: number;
  puntos_ganados: number;
  credito_usado: number; // parte del total que se pagó con crédito
  tiene_candy: boolean;
  candy_subtotal: number; // parte del subtotal que es candy
  candy_descuento: number; // parte del descuento del cupón que le tocó al candy
  pagada_at: string;
  entrada_validada_at: string | null;
  candy_entregado_at: string | null;
  cancelada_at: string | null;
  cancelada_motivo: 'cliente' | 'cine' | null;
  created_at: string;
  funciones: {
    inicio: string;
    idioma: IdiomaFuncion;
    peliculas: { nombre: string; imagen_url: string; restriccion_edad: number };
    salas: { numero: number; formato: FormatoSala };
  };
  compra_butacas: { butaca_codigo: string }[];
  compra_items: CompraItem[];
  compra_combos: { nombre: string; cantidad: number }[];
}
