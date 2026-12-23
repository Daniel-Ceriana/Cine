import { validarVariables } from './variables-entorno.js';

const JWT_SECRET = 'x'.repeat(32);

describe('validarVariables', () => {
  it('acepta la configuración mínima y completa el puerto por defecto', () => {
    const variables = validarVariables({ DATABASE_URL: 'postgres://u:p@localhost:5432/b', JWT_SECRET });
    expect(variables.DATABASE_URL).toBe('postgres://u:p@localhost:5432/b');
    expect(variables.PORT).toBe(3000);
  });

  it('convierte PORT de texto a número (en process.env todo es texto)', () => {
    const variables = validarVariables({ DATABASE_URL: 'postgres://x', JWT_SECRET, PORT: '10000' });
    expect(variables.PORT).toBe(10000);
  });

  it('no arranca sin DATABASE_URL y dice qué falta', () => {
    expect(() => validarVariables({})).toThrow(/Falta DATABASE_URL/);
    expect(() => validarVariables({ DATABASE_URL: '' })).toThrow(/Falta DATABASE_URL/);
  });

  it('rechaza un puerto inválido', () => {
    expect(() => validarVariables({ DATABASE_URL: 'postgres://x', JWT_SECRET, PORT: 'abc' })).toThrow(/PORT/);
    expect(() => validarVariables({ DATABASE_URL: 'postgres://x', JWT_SECRET, PORT: '70000' })).toThrow(/PORT/);
  });

  it('no arranca sin una clave de firma de 32 caracteres o más', () => {
    expect(() => validarVariables({ DATABASE_URL: 'postgres://x' })).toThrow(/JWT_SECRET/);
    expect(() => validarVariables({ DATABASE_URL: 'postgres://x', JWT_SECRET: 'corta' })).toThrow(/JWT_SECRET/);
  });

  it('si falta algo opcional queda la opción más segura', () => {
    const variables = validarVariables({ DATABASE_URL: 'postgres://x', JWT_SECRET, PROPIETARIO_EMAIL: '' });
    expect(variables.ENTORNO).toBe('produccion');
    expect(variables.ACCESO_RAPIDO).toBe('no');
    expect(variables.PROPIETARIO_EMAIL).toBeUndefined();
  });

  it('rechaza valores que no existen y una contraseña de propietario corta', () => {
    const base = { DATABASE_URL: 'postgres://x', JWT_SECRET };
    expect(() => validarVariables({ ...base, ENTORNO: 'prod' })).toThrow(/ENTORNO/);
    expect(() => validarVariables({ ...base, ACCESO_RAPIDO: 'true' })).toThrow(/ACCESO_RAPIDO/);
    expect(() => validarVariables({ ...base, PROPIETARIO_PASSWORD: 'corta' })).toThrow(/PROPIETARIO_PASSWORD/);
  });
});
