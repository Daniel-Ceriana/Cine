import { numerico } from './transformadores.js';

describe('transformador numerico', () => {
  it('convierte el texto que devuelve Postgres en número', () => {
    expect(numerico.from('1000.00')).toBe(1000);
    expect(numerico.from('0.50')).toBe(0.5);
  });

  it('respeta los valores vacíos', () => {
    expect(numerico.from(null)).toBeNull();
  });

  it('al guardar deja el número tal cual', () => {
    expect(numerico.to(1234.56)).toBe(1234.56);
  });
});
