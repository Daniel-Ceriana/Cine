import { entradasGratis } from './dos-por-uno.js';

export interface ProductoElegido {
  id: string;
  cantidad: number;
  precio: number;
  costoPuntos: number | null; // null = no se puede canjear
}

// Cuántas unidades se pagan con puntos. No importa cuáles: todas las entradas de una función valen lo mismo
export interface PagoConPuntos {
  entradas: number;
  productos: Record<string, number>; // id del producto -> unidades
}

export interface DatosCompra {
  butacas: number;
  butacasVip: number; // cuántas de esas son VIP
  precioEntrada: number; // el vigente: de preventa o normal, sin el recargo VIP
  recargoVip: number;
  productos: ProductoElegido[];
  combos: { cantidad: number; precio: number }[];
  hay2x1: boolean;
  conCuenta: boolean; // sin cuenta no hay cupón, puntos ni crédito
  cupon: { porcentaje: number } | null;
  costoEntradaPuntos: number | null; // null = el canje está desactivado
  conPuntos: PagoConPuntos;
  credito: number; // cuánto crédito se puede usar (0 = no lo usa)
}

type Beneficio = '2x1' | 'cupon';

export interface Desglose {
  entradas: number; // todas, sin descuento
  recargoVip: number;
  candy: number; // productos y combos
  beneficio: Beneficio | null; // el que se aplicó
  descartado: Beneficio | null; // el otro, si también le correspondía: para explicar por qué
  entradasGratis: number;
  descuento2x1: number;
  valorCompra: number; // hasta acá, lo que vale la compra; lo que sigue es con qué se paga
  conPuntos: PagoConPuntos; // lo que de verdad se cubrió: puede ser menos que lo pedido
  puntosUsados: number;
  cubiertoConPuntos: number; // en pesos
  descuentoCupon: number;
  total: number;
  creditoUsado: number;
  aPagar: number;
  puntosGanados: number;
}

// Cuánto sale una compra y cómo se paga (reglas de P2). El 2x1 y el cupón no se suman: se hacen las dos cuentas y queda la que da
// el total más bajo. Si empatan, el 2x1: así el cupón queda para otra compra.
// NO controla que alcance el saldo de puntos: eso lo hace quien la llama, con la cuenta bloqueada.
export function calcularDesglose(datos: DatosCompra): Desglose {
  const cuentas = beneficiosPosibles(datos).map((b) => hacerCuenta(datos, b));
  const elegida = cuentas.reduce((mejor, c) => (c.total < mejor.total ? c : mejor));
  const otra = cuentas.find((c) => c !== elegida);
  return { ...elegida, descartado: otra?.beneficio ?? null };
}

// El 2x1 va primero porque gana los empates
export function beneficiosPosibles(datos: DatosCompra): (Beneficio | null)[] {
  const posibles: Beneficio[] = [];
  if (datos.hay2x1 && entradasGratis(datos.butacas) > 0) posibles.push('2x1');
  if (datos.conCuenta && datos.cupon) posibles.push('cupon');
  return posibles.length > 0 ? posibles : [null];
}

// La cuenta con un beneficio dado. Se hace en centavos enteros: en JavaScript 0.1 + 0.2 da 0.30000000000000004
export function hacerCuenta(datos: DatosCompra, beneficio: Beneficio | null): Desglose {
  const precioEntrada = centavos(datos.precioEntrada);
  const entradas = datos.butacas * precioEntrada;
  const recargoVip = datos.butacasVip * centavos(datos.recargoVip);
  const candy = [...datos.productos, ...datos.combos].reduce((suma, p) => suma + p.cantidad * centavos(p.precio), 0);
  const gratis = beneficio === '2x1' ? entradasGratis(datos.butacas) : 0;
  const descuento2x1 = gratis * precioEntrada;
  const valorCompra = entradas + recargoVip + candy - descuento2x1;

  // Los puntos pagan las entradas que el 2x1 no regaló y los productos sueltos con costo en puntos. Nunca los combos ni el
  // recargo VIP. Lo que se pida de más no se cobra.
  const conPuntos: PagoConPuntos = { entradas: 0, productos: {} };
  let puntosUsados = 0;
  let cubierto = 0;
  if (datos.conCuenta) {
    if (datos.costoEntradaPuntos !== null) {
      conPuntos.entradas = Math.min(datos.conPuntos.entradas, datos.butacas - gratis);
      puntosUsados += conPuntos.entradas * datos.costoEntradaPuntos;
      cubierto += conPuntos.entradas * precioEntrada;
    }
    for (const p of datos.productos) {
      const unidades = Math.min(datos.conPuntos.productos[p.id] ?? 0, p.cantidad);
      if (p.costoPuntos === null || unidades === 0) continue;
      conPuntos.productos[p.id] = unidades;
      puntosUsados += unidades * p.costoPuntos;
      cubierto += unidades * centavos(p.precio);
    }
  }

  // El cupón se calcula sobre lo que queda en dinero, y el crédito va al final
  const queda = valorCompra - cubierto;
  const descuentoCupon = beneficio === 'cupon' ? Math.round((queda * datos.cupon!.porcentaje) / 100) : 0;
  const total = queda - descuentoCupon;
  const creditoUsado = datos.conCuenta ? Math.min(centavos(datos.credito), total) : 0;
  const aPagar = total - creditoUsado;

  return {
    entradas: pesos(entradas),
    recargoVip: pesos(recargoVip),
    candy: pesos(candy),
    beneficio,
    descartado: null,
    entradasGratis: gratis,
    descuento2x1: pesos(descuento2x1),
    valorCompra: pesos(valorCompra),
    conPuntos,
    puntosUsados,
    cubiertoConPuntos: pesos(cubierto),
    descuentoCupon: pesos(descuentoCupon),
    total: pesos(total),
    creditoUsado: pesos(creditoUsado),
    aPagar: pesos(aPagar),
    puntosGanados: datos.conCuenta ? Math.floor(aPagar / 100) : 0, // 1 por cada peso pagado en dinero
  };
}

const centavos = (importe: number) => Math.round(importe * 100);
const pesos = (importe: number) => importe / 100;
