import { motivoParaNoValidar } from './reglas-validacion.js';

const INICIO = new Date('2027-01-10T20:00:00-03:00'); // dura 90 minutos: termina a las 21:30
const compra = {
  estado: 'pagada',
  canceladaMotivo: null,
  tieneCandy: true,
  entradaValidadaAt: null,
  candyEntregadoAt: null,
  funcion: { inicio: INICIO, activa: true, pelicula: { duracionMinutos: 90 } },
};
const alas = (hora: string) => new Date(`2027-01-10T${hora}:00-03:00`);

describe('motivoParaNoValidar', () => {
  it.each([
    ['un minuto antes de que se habilite', '18:59', 'Todavía es pronto: se puede validar desde el 10/01/2027 19:00'],
    ['justo una hora antes', '19:00', null],
    ['empezada', '20:45', null],
    ['en el último minuto', '21:30', null],
    ['terminada', '21:31', 'La función ya terminó'],
  ])('%s', (_caso, hora, motivo) => {
    expect(motivoParaNoValidar(compra, 'entrada', alas(hora))).toBe(motivo);
    expect(motivoParaNoValidar(compra, 'candy', alas(hora))).toBe(motivo);
  });

  it.each([
    ['sin pagar', { estado: 'pendiente' }, 'La compra no está paga'],
    ['cancelada por el cliente', { estado: 'cancelada', canceladaMotivo: 'cliente' as const }, 'La compra fue cancelada'],
    ['cancelada por el cine', { estado: 'cancelada', canceladaMotivo: 'cine' as const }, 'El cine canceló la función'],
  ])('una compra %s', (_caso, cambios, motivo) => {
    expect(motivoParaNoValidar({ ...compra, ...cambios }, 'entrada', INICIO)).toBe(motivo);
  });

  it('sin productos no hay candy que entregar, pero la entrada vale', () => {
    const sinCandy = { ...compra, tieneCandy: false };
    expect(motivoParaNoValidar(sinCandy, 'candy', INICIO)).toBe('Esta compra no incluye productos del candy');
    expect(motivoParaNoValidar(sinCandy, 'entrada', INICIO)).toBeNull();
  });
});
