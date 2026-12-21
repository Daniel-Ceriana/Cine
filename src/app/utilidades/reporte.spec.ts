import { FilaReporte } from '../modelos/reporte-model';
import { COLUMNAS_REPORTE, formatoPesos, nombreArchivoReporte, textoPeriodo, totalizar } from './reporte';

// Una fila del reporte con todo en 0, salvo lo que se indique
function fila(cambios: Partial<FilaReporte>): FilaReporte {
  const vacia = Object.fromEntries(COLUMNAS_REPORTE.map((c) => [c.clave, 0]));
  return { dia: '2026-12-21', ...vacia, ...cambios } as FilaReporte;
}

describe('reporte de facturación', () => {
  it('totalizar suma cada columna por separado', () => {
    const total = totalizar([
      fila({ entradas: 2, ventas_total: 10000, cancelado: 0, neto: 10000 }),
      fila({ entradas: 3, ventas_total: 15000, cancelado: 5000, neto: 10000 }),
    ]);
    expect(total).toMatchObject({ entradas: 5, ventas_total: 25000, cancelado: 5000, neto: 20000, compras: 0 });
  });

  it('el neto puede ser negativo: un día con más cancelaciones que ventas', () => {
    expect(totalizar([fila({ cancelado: 5000, neto: -5000 })]).neto).toBe(-5000);
  });

  it('sumar centavos no deja decimales de más (0,1 + 0,2 no es 0,30000000000000004)', () => {
    expect(totalizar([fila({ neto: 0.1 }), fila({ neto: 0.2 })]).neto).toBe(0.3);
  });

  it('un período sin ventas da todo en 0', () => {
    expect(Object.values(totalizar([])).every((valor) => valor === 0)).toBe(true);
  });

  it('los importes se escriben en formato argentino', () => {
    expect(formatoPesos(12500.5)).toBe('12.500,50');
  });

  it('un solo día no se muestra como un rango', () => {
    expect(textoPeriodo('2026-12-21', '2026-12-21')).toBe('21/12/2026');
    expect(textoPeriodo('2026-12-01', '2026-12-21')).toBe('01/12/2026 al 21/12/2026');
  });

  it('el nombre del archivo lleva el período', () => {
    expect(nombreArchivoReporte('2026-12-01', '2026-12-21')).toBe('reporte-facturacion_2026-12-01_a_2026-12-21');
  });
});
