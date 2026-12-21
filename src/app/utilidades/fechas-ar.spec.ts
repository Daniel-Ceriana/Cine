import {
  aIsoAr, diaSemana, enRangoHorario, etiquetaCorta, formatearDia, formatearHora, hoyAr, lunesDe, partesAr, sumarDias,
} from './fechas-ar';

describe('fechas en hora argentina', () => {
  afterEach(() => vi.useRealTimers());

  describe('hoyAr', () => {
    // Argentina está 3 horas atrás de UTC: entre las 21:00 y la medianoche, en UTC ya es el día siguiente
    it.each([
      ['2026-12-22T02:59:59Z', '2026-12-21', 'las 23:59 del 21'],
      ['2026-12-22T03:00:00Z', '2026-12-22', 'la medianoche del 22'],
      ['2027-01-01T01:00:00Z', '2026-12-31', 'las 22:00 de fin de año'],
    ])('%s es el %s (%s)', (ahora, esperado) => {
      vi.setSystemTime(new Date(ahora));
      expect(hoyAr()).toBe(esperado);
    });
  });

  it('partesAr convierte un momento en el día y la hora de Argentina', () => {
    expect(partesAr('2026-12-22T01:30:00+00:00')).toEqual({ fecha: '2026-12-21', hora: '22:30' });
    expect(partesAr('2026-12-22T03:00:00Z')).toEqual({ fecha: '2026-12-22', hora: '00:00' }); // 00:00 y no 24:00
  });

  it('aIsoAr y partesAr son inversas: lo que se guarda es lo que se lee', () => {
    expect(partesAr(aIsoAr('2026-12-31', '23:30'))).toEqual({ fecha: '2026-12-31', hora: '23:30' });
  });

  it('formatearHora y formatearDia muestran el momento en hora argentina', () => {
    expect(formatearHora('2026-12-22T01:30:00Z')).toBe('22:30');
    expect(formatearDia('2026-12-22T01:30:00Z')).toBe('lunes, 21 de diciembre');
  });

  it.each([
    ['2026-12-31', 1, '2027-01-01'],
    ['2027-03-01', -1, '2027-02-28'],
    ['2028-02-28', 1, '2028-02-29'], // año bisiesto
    ['2026-12-21', 0, '2026-12-21'],
  ])('sumarDias: %s + (%i) = %s', (fecha, dias, esperado) => {
    expect(sumarDias(fecha, dias)).toBe(esperado);
  });

  it.each([
    ['2026-12-21', '2026-12-21', 'un lunes es su propio lunes'],
    ['2026-12-27', '2026-12-21', 'el domingo cierra la semana'],
    ['2027-01-01', '2026-12-28', 'la semana puede empezar el año anterior'],
  ])('lunesDe(%s) = %s (%s)', (fecha, esperado) => {
    expect(lunesDe(fecha)).toBe(esperado);
  });

  it('el día de la semana no se corre por la zona horaria', () => {
    expect(diaSemana('2026-12-20')).toBe(0); // domingo
    expect(etiquetaCorta('2026-12-21')).toBe('lun 21/12');
  });

  describe('enRangoHorario', () => {
    it.each([
      ['18:00', '18:00', '22:00', true, 'el límite inicial entra'],
      ['22:00', '18:00', '22:00', true, 'el límite final entra'],
      ['17:59', '18:00', '22:00', false, 'un minuto antes no entra'],
      ['23:30', '22:00', '02:00', true, 'cruza la medianoche: antes de las 12'],
      ['01:00', '22:00', '02:00', true, 'cruza la medianoche: después de las 12'],
      ['15:00', '22:00', '02:00', false, 'cruza la medianoche: la tarde queda afuera'],
      ['09:00', '', '', true, 'sin límites entra todo'],
      ['09:00', '10:00', '', false, 'solo con "desde"'],
      ['09:00', '', '10:00', true, 'solo con "hasta"'],
    ])('%s entre "%s" y "%s" -> %s (%s)', (hora, desde, hasta, esperado) => {
      expect(enRangoHorario(hora, desde, hasta)).toBe(esperado);
    });
  });
});
