import { FilaReporte } from '../modelos/reporte-model';
import { entradasYCandy, puntosOcupacion, textoPorcentaje, ventasPorDia } from './graficos-datos';
import { periodoDe } from './periodos';

const venta = (dia: string, ventas_entradas: number, ventas_candy = 0) =>
  ({ dia, ventas_entradas, ventas_candy, ventas_total: ventas_entradas + ventas_candy }) as FilaReporte;

const DICIEMBRE = periodoDe('mes', '2026-12-01'); // 31 días
const NOVIEMBRE = periodoDe('mes', '2026-11-01'); // 30 días

describe('ventasPorDia', () => {
  const puntos = ventasPorDia(
    [venta('2026-11-02', 700), venta('2026-12-02', 1000, 500)],
    'mes', DICIEMBRE, NOVIEMBRE, '2026-12-21',
  );

  it('compara cada día con el mismo día del mes anterior', () => {
    expect(puntos[1]).toEqual({ etiqueta: '2', actual: 1500, anterior: 700 });
  });

  it('un día sin ventas vale 0, pero uno que todavía no llegó queda sin dato', () => {
    expect(puntos[20].actual).toBe(0); // 21/12: hoy
    expect(puntos[21].actual).toBeNull(); // 22/12: mañana
  });

  it('si un mes es más corto, los días que no tiene quedan sin dato', () => {
    expect(puntos).toHaveLength(31);
    expect(puntos[30].anterior).toBeNull(); // no hay 31 de noviembre
  });

  it('si el mes anterior es el más largo, tampoco se pierden días', () => {
    const enero = periodoDe('mes', '2027-01-01');
    const febrero = periodoDe('mes', '2027-02-01');
    expect(ventasPorDia([], 'mes', febrero, enero, '2027-02-28')).toHaveLength(31);
  });

  it('en la semana, las etiquetas son los días', () => {
    const semana = periodoDe('semana', '2026-12-21');
    const etiquetas = ventasPorDia([], 'semana', semana, periodoDe('semana', '2026-12-14'), '2026-12-21').map((p) => p.etiqueta);
    expect(etiquetas).toEqual(['lun', 'mar', 'mié', 'jue', 'vie', 'sáb', 'dom']);
  });
});

describe('entradasYCandy', () => {
  it('en el mes hay una barra por semana, cortada en los extremos', () => {
    // diciembre de 2026 empieza un martes y termina un jueves
    expect(entradasYCandy([], 'mes', DICIEMBRE).map((b) => b.etiqueta)).toEqual(['1-6', '7-13', '14-20', '21-27', '28-31']);
  });

  it('una semana de un solo día se nombra con ese día', () => {
    // noviembre de 2026 empieza un domingo
    expect(entradasYCandy([], 'mes', NOVIEMBRE)[0].etiqueta).toBe('1');
  });

  it('suma las ventas de cada semana y no cuenta las de afuera del período', () => {
    const ventas = [venta('2026-11-30', 9999), venta('2026-12-07', 1000, 200), venta('2026-12-13', 500, 300)];
    const barras = entradasYCandy(ventas, 'mes', DICIEMBRE);
    expect(barras[0]).toMatchObject({ entradas: 0, candy: 0 });
    expect(barras[1]).toMatchObject({ entradas: 1500, candy: 500 });
  });

  it('en la semana hay una barra por día', () => {
    expect(entradasYCandy([], 'semana', periodoDe('semana', '2026-12-21'))).toHaveLength(7);
  });
});

describe('puntosOcupacion', () => {
  const dato = (dia_semana: number, hora: number, vendidas = 0, capacidad = 518) => ({ dia_semana, hora, funciones: 1, vendidas, capacidad });

  it('ubica cada punto por día y horario, con la madrugada después de la noche', () => {
    const puntos = puntosOcupacion([dato(1, 0), dato(1, 22), dato(7, 15)]);
    expect(puntos.map((p) => [p.dia, p.hora, p.columna, p.renglon])).toEqual([
      ['Lun', '0 h', 0, 2],
      ['Lun', '22 h', 0, 1],
      ['Dom', '15 h', 6, 0],
    ]);
  });

  it('calcula el porcentaje, y sin capacidad da 0 en vez de dividir por 0', () => {
    expect(puntosOcupacion([dato(1, 20, 259)])[0].porcentaje).toBe(50);
    expect(puntosOcupacion([dato(1, 20, 0, 0)])[0].porcentaje).toBe(0);
  });

  it('el porcentaje se escribe con coma y un decimal como máximo', () => {
    expect(textoPorcentaje(3.456)).toBe('3,5 %');
    expect(textoPorcentaje(50)).toBe('50 %');
  });
});
