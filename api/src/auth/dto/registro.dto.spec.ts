import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { primerError } from '../../comun/errores/validacion.js';
import { RegistroDto } from './registro.dto.js';

const valido = {
  nombre: 'Ana',
  apellido: 'Pérez',
  fecha_nacimiento: '1995-04-20',
  email: 'ana@example.com',
  password: '12345678',
};

function errorDe(cambios: object) {
  const errores = validateSync(plainToInstance(RegistroDto, { ...valido, ...cambios }));
  return errores.length ? primerError(errores) : null;
}

describe('RegistroDto', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-23T15:00:00Z'));
  });
  afterEach(() => vi.useRealTimers());

  it('acepta los datos correctos', () => {
    expect(errorDe({})).toBeNull();
  });

  it('la contraseña va de 8 a 128 caracteres', () => {
    expect(errorDe({ password: '1234567' })?.campo).toBe('password');
    expect(errorDe({ password: 'x'.repeat(128) })).toBeNull();
    expect(errorDe({ password: 'x'.repeat(129) })?.campo).toBe('password');
  });

  it('se puede registrar desde el día en que cumple 10', () => {
    expect(errorDe({ fecha_nacimiento: '2016-12-23' })).toBeNull();
    expect(errorDe({ fecha_nacimiento: '2016-12-24' })?.mensaje).toMatch(/al menos 10 años/);
  });

  it.each([
    [{ fecha_nacimiento: '2027-01-01' }, 'La fecha no puede ser futura'],
    [{ fecha_nacimiento: '1995-02-31' }, 'La fecha de nacimiento no es válida'],
    [{ fecha_nacimiento: undefined }, 'La fecha de nacimiento no es válida'],
    [{ nombre: undefined }, 'El nombre es obligatorio'],
    [{ nombre: '    ' }, 'El nombre tiene que tener entre 2 y 50 letras'],
    [{ apellido: 'P3rez' }, 'El apellido solo puede tener letras'],
    [{ email: 'no-es-email' }, 'El email no es válido'],
    [{ password: undefined }, 'La contraseña es obligatoria'],
  ])('%j -> %s', (cambios, mensaje) => {
    expect(errorDe(cambios)?.mensaje).toBe(mensaje);
  });
});
