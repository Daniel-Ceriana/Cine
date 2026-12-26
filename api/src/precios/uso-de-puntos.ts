import { beneficiosPosibles, DatosCompra, hacerCuenta, PagoConPuntos } from './desglose.js';
import { entradasGratis } from './dos-por-uno.js';

// Una forma de gastar puntos. Cada una apunta a la anterior: así no se copia la lista de unidades en cada paso
interface Combinacion {
  puntos: number;
  valor: number; // cuánto dinero cubre
  id?: string; // la última unidad que se agregó
  anterior?: Combinacion;
}

const ENTRADA = 'entrada'; // no choca con un producto: sus ids son uuid

// "Usar mis puntos" sin elegir a mano: la combinación que deja el total más bajo y, a igual total, la que gasta menos puntos.
//
// Probar todas no sirve: con 10 productos canjeables y hasta 10 unidades de cada uno son 11^10. Es el "problema de la mochila":
// se agregan las unidades de a una y, en cada paso, se tiran las combinaciones que nunca van a convenir (las que gastan lo mismo
// o más que otra y no cubren más dinero). Las que quedan son pocas.
export function mejorUsoDePuntos(datos: DatosCompra, saldo: number): PagoConPuntos {
  let mejor = {
    total: Infinity,
    puntosUsados: 0,
    conPuntos: { entradas: 0, productos: {} } as PagoConPuntos,
  };

  for (const beneficio of beneficiosPosibles(datos)) {
    const entradas = datos.butacas - (beneficio === '2x1' ? entradasGratis(datos.butacas) : 0);
    for (const combinacion of combinacionesUtiles(datos, entradas, saldo)) {
      const cuenta = hacerCuenta({ ...datos, conPuntos: aPago(combinacion) }, beneficio);
      const gana = cuenta.total < mejor.total || (cuenta.total === mejor.total && cuenta.puntosUsados < mejor.puntosUsados);
      if (gana) mejor = cuenta;
    }
  }
  return mejor.conPuntos;
}

function combinacionesUtiles(datos: DatosCompra, entradas: number, saldo: number): Combinacion[] {
  const canjeables = [
    {
      id: ENTRADA,
      cantidad: entradas,
      precio: datos.precioEntrada,
      costoPuntos: datos.costoEntradaPuntos,
    },
    ...datos.productos,
  ];
  let utiles: Combinacion[] = [{ puntos: 0, valor: 0 }];
  for (const { id, cantidad, precio, costoPuntos } of canjeables) {
    if (costoPuntos === null) continue;
    for (let unidad = 0; unidad < cantidad; unidad++) {
      const conUnaMas = utiles
        .filter((c) => c.puntos + costoPuntos <= saldo)
        .map((c) => ({ puntos: c.puntos + costoPuntos, valor: c.valor + precio, id, anterior: c }));
      if (conUnaMas.length === 0) break; // no alcanza ni para una
      utiles = sinLasQueNuncaConvienen([...utiles, ...conUnaMas]);
    }
  }
  return utiles;
}

// De menos a más puntos, solo queda la que cubre más dinero que todas las anteriores
function sinLasQueNuncaConvienen(combinaciones: Combinacion[]): Combinacion[] {
  let maximo = -1;
  return combinaciones
    .sort((a, b) => a.puntos - b.puntos || b.valor - a.valor)
    .filter((c) => {
      if (c.valor <= maximo) return false;
      maximo = c.valor;
      return true;
    });
}

function aPago(combinacion: Combinacion): PagoConPuntos {
  const pago: PagoConPuntos = { entradas: 0, productos: {} };
  for (let c: Combinacion | undefined = combinacion; c?.id; c = c.anterior) {
    if (c.id === ENTRADA) pago.entradas++;
    else pago.productos[c.id] = (pago.productos[c.id] ?? 0) + 1;
  }
  return pago;
}
