import { FilaReporte } from '../modelos/reporte-model';
import { FilaOcupacion } from '../modelos/ocupacion-model';
import { etiquetaCorta, lunesDe, sumarDias } from './fechas-ar';
import { Periodo, VistaPeriodo } from './periodos';

// Las cuentas de los gráficos: pasan las filas que devuelve la base a lo que se dibuja.

function diasEntre(desde: string, hasta: string): string[] {
  const dias: string[] = [];
  for (let dia = desde; dia <= hasta; dia = sumarDias(dia, 1)) dias.push(dia);
  return dias;
}

const numeroDeDia = (iso: string) => Number(iso.slice(8, 10));
const nombreDeDia = (iso: string) => etiquetaCorta(iso).slice(0, 3); // 'lun'

// ---- Ventas por día, comparadas con el período anterior ----
export interface PuntoVentas {
  etiqueta: string; // '15' en el mes, 'lun' en la semana
  actual: number | null; // null = no hay dato: el día todavía no llegó o ese mes no tiene ese día
  anterior: number | null;
}

// El reporte solo trae los días con movimiento: los que faltan valen 0.
// El día 1 se compara con el día 1 del mes anterior (o el lunes con el lunes).
export function ventasPorDia(
  filas: FilaReporte[],
  vista: VistaPeriodo,
  actual: Periodo,
  anterior: Periodo,
  hoy: string,
): PuntoVentas[] {
  const ventas = new Map(filas.map((f) => [f.dia, f.ventas_total]));
  const venta = (dia: string | undefined) => (!dia || dia > hoy ? null : (ventas.get(dia) ?? 0));

  const dias = diasEntre(actual.desde, actual.hasta);
  const diasAnteriores = diasEntre(anterior.desde, anterior.hasta);
  const largo = Math.max(dias.length, diasAnteriores.length);

  return Array.from({ length: largo }, (_, i) => ({
    etiqueta: vista === 'mes' ? String(i + 1) : nombreDeDia(dias[i]),
    actual: venta(dias[i]),
    anterior: venta(diasAnteriores[i]),
  }));
}

// ---- Entradas y candy ----
export interface BarraVentas {
  etiqueta: string; // '7-13' en el mes, 'lun' en la semana
  entradas: number;
  candy: number;
}

// En el mes, una barra por semana (de lunes a domingo, cortada en los extremos del mes); en la semana, una por día
export function entradasYCandy(filas: FilaReporte[], vista: VistaPeriodo, periodo: Periodo): BarraVentas[] {
  const grupos = new Map<string, string[]>(); // el lunes (o el día) -> los días que junta
  for (const dia of diasEntre(periodo.desde, periodo.hasta)) {
    const clave = vista === 'mes' ? lunesDe(dia) : dia;
    grupos.set(clave, [...(grupos.get(clave) ?? []), dia]);
  }

  return [...grupos.values()].map((dias) => {
    const primero = dias[0];
    const ultimo = dias[dias.length - 1];
    const delGrupo = filas.filter((f) => f.dia >= primero && f.dia <= ultimo);

    let etiqueta = nombreDeDia(primero);
    if (vista === 'mes') {
      etiqueta = String(numeroDeDia(primero));
      if (ultimo !== primero) etiqueta += `-${numeroDeDia(ultimo)}`;
    }
    return {
      etiqueta,
      entradas: delGrupo.reduce((suma, f) => suma + f.ventas_entradas, 0),
      candy: delGrupo.reduce((suma, f) => suma + f.ventas_candy, 0),
    };
  });
}

// ---- Ocupación por día y horario ----
export const DIAS_SEMANA = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];

export interface PuntoOcupacion {
  dia: string; // 'Lun'
  hora: string; // '19 h'
  columna: number; // posición en el gráfico: 0 = lunes
  renglon: number; // posición en el gráfico: 0 = el horario más temprano
  porcentaje: number;
  funciones: number;
}

export function puntosOcupacion(filas: FilaOcupacion[]): PuntoOcupacion[] {
  // Las funciones de la madrugada van al final, después de las de la noche
  const orden = (hora: number) => (hora < 6 ? hora + 24 : hora);
  const horas = [...new Set(filas.map((f) => f.hora))].sort((a, b) => orden(a) - orden(b));

  return filas.map((f) => ({
    dia: DIAS_SEMANA[f.dia_semana - 1],
    hora: `${f.hora} h`,
    columna: f.dia_semana - 1,
    renglon: horas.indexOf(f.hora),
    porcentaje: f.capacidad > 0 ? (f.vendidas / f.capacidad) * 100 : 0,
    funciones: f.funciones,
  }));
}

// 3.456 -> '3,5 %'
export function textoPorcentaje(n: number): string {
  return `${n.toLocaleString('es-AR', { maximumFractionDigits: 1 })} %`;
}
