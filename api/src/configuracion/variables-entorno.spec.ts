import { validarVariables } from './variables-entorno.js';

describe('validarVariables', () => {
  it('acepta la configuración mínima y completa el puerto por defecto', () => {
    const variables = validarVariables({ DATABASE_URL: 'postgres://u:p@localhost:5432/b' });
    expect(variables.DATABASE_URL).toBe('postgres://u:p@localhost:5432/b');
    expect(variables.PORT).toBe(3000);
  });

  it('convierte PORT de texto a número (en process.env todo es texto)', () => {
    const variables = validarVariables({ DATABASE_URL: 'postgres://x', PORT: '10000' });
    expect(variables.PORT).toBe(10000);
  });

  it('no arranca sin DATABASE_URL y dice qué falta', () => {
    expect(() => validarVariables({})).toThrow(/Falta DATABASE_URL/);
    expect(() => validarVariables({ DATABASE_URL: '' })).toThrow(/Falta DATABASE_URL/);
  });

  it('rechaza un puerto inválido', () => {
    expect(() => validarVariables({ DATABASE_URL: 'postgres://x', PORT: 'abc' })).toThrow(/PORT/);
    expect(() => validarVariables({ DATABASE_URL: 'postgres://x', PORT: '70000' })).toThrow(/PORT/);
  });
});
