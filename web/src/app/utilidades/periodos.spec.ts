import { moverPeriodo, periodoDe } from './periodos';

describe('períodos de los gráficos', () => {
  it('la semana va de lunes a domingo', () => {
    expect(periodoDe('semana', '2026-12-23')).toEqual({
      desde: '2026-12-21',
      hasta: '2026-12-27',
      etiqueta: 'Semana del 21/12 al 27/12',
    });
  });

  it.each([
    ['2026-12-21', '2026-12-01', '2026-12-31'],
    ['2027-02-10', '2027-02-01', '2027-02-28'],
    ['2028-02-10', '2028-02-01', '2028-02-29'], // año bisiesto
  ])('el mes de %s va del %s al %s', (referencia, desde, hasta) => {
    expect(periodoDe('mes', referencia)).toMatchObject({ desde, hasta });
  });

  it('el nombre del mes empieza con mayúscula', () => {
    expect(periodoDe('mes', '2026-12-21').etiqueta).toBe('Diciembre de 2026');
  });

  it('mover un mes desde el día 31 no se saltea los meses más cortos', () => {
    expect(periodoDe('mes', moverPeriodo('mes', '2027-01-31', 1)).desde).toBe('2027-02-01');
    expect(periodoDe('mes', moverPeriodo('mes', '2026-12-31', -1)).desde).toBe('2026-11-01');
  });

  it('mover cruza el cambio de año', () => {
    expect(periodoDe('mes', moverPeriodo('mes', '2026-12-21', 1)).desde).toBe('2027-01-01');
    expect(periodoDe('semana', moverPeriodo('semana', '2026-12-30', 1)).desde).toBe('2027-01-04');
  });
});
