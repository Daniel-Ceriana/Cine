import { BadRequestException, NotFoundException, ServiceUnavailableException } from '@nestjs/common';
import { QueryFailedError } from 'typeorm';
import { ErroresFilter } from './errores.filter.js';

// Simula el error que devuelve TypeORM cuando Postgres rechaza una consulta
function errorDeBase(code: string, constraint?: string): QueryFailedError {
  return new QueryFailedError('insert ...', [], Object.assign(new Error('pg'), { code, constraint }));
}

describe('ErroresFilter', () => {
  const filtro = new ErroresFilter();

  describe('errores HTTP', () => {
    it('respeta el mensaje en castellano que lanza nuestro código', () => {
      const error = new NotFoundException({ mensaje: 'La película no existe' });
      expect(filtro.traducir(error)).toEqual([404, { mensaje: 'La película no existe' }]);
    });

    it('conserva el campo cuando viene', () => {
      const error = new BadRequestException({ mensaje: 'El email no es válido', campo: 'email' });
      expect(filtro.traducir(error)).toEqual([400, { mensaje: 'El email no es válido', campo: 'email' }]);
    });

    it('traduce los mensajes en inglés que arma Nest (por ejemplo, una ruta que no existe)', () => {
      const error = new NotFoundException('Cannot GET /api/nada');
      expect(filtro.traducir(error)).toEqual([404, { mensaje: 'No se encontró lo que buscabas' }]);
    });

    it('usa el mensaje genérico para un estado sin traducción', () => {
      const [estado, cuerpo] = filtro.traducir(new ServiceUnavailableException());
      expect(estado).toBe(503);
      expect(cuerpo.mensaje).toMatch(/error inesperado/);
    });
  });

  describe('errores de la base', () => {
    it('usa el mensaje propio de una restricción conocida', () => {
      expect(filtro.traducir(errorDeBase('23505', 'usuarios_email_unico'))).toEqual([
        409,
        { mensaje: 'Ya hay una cuenta con ese email', campo: 'email' },
      ]);
      expect(filtro.traducir(errorDeBase('23P01', 'funciones_sin_solapamiento'))).toEqual([
        409,
        { mensaje: 'La sala ya tiene otra función en ese horario' },
      ]);
    });

    it.each([
      ['23505', 409, 'Ya existe un registro con esos datos'],
      ['23503', 409, 'No se puede completar: hay datos relacionados'],
      ['23514', 400, 'Algún dato no cumple las reglas permitidas'],
      ['23P01', 409, 'Se superpone con otro registro existente'],
      ['22001', 400, 'Un texto supera el largo permitido'],
    ])('código %s -> %i con mensaje genérico', (code, estado, mensaje) => {
      expect(filtro.traducir(errorDeBase(code, 'restriccion_sin_mensaje'))).toEqual([estado, { mensaje }]);
    });

    it('un código de Postgres desconocido es un 500', () => {
      expect(filtro.traducir(errorDeBase('XX000'))[0]).toBe(500);
    });
  });

  it('cualquier otro error es un 500 sin mostrar el detalle', () => {
    expect(filtro.traducir(new TypeError('x is undefined'))).toEqual([
      500,
      { mensaje: 'Ocurrió un error inesperado. Probá de nuevo en un rato' },
    ]);
  });
});
