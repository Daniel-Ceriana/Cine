import { Type } from 'class-transformer';
import { IsEmail, IsInt, Min, ValidateNested, validateSync } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { primerError } from './validacion.js';

// DTOs de ejemplo, solo para la prueba
class ItemDto {
  @IsInt({ message: 'La cantidad tiene que ser un número entero' })
  @Min(1, { message: 'La cantidad mínima es 1' })
  cantidad!: number;
}

class PedidoDto {
  @IsEmail({}, { message: 'El email no es válido' })
  email!: string;

  @ValidateNested({ each: true })
  @Type(() => ItemDto)
  items!: ItemDto[];
}

class SinMensajeDto {
  @IsInt() // sin mensaje propio: class-validator lo arma en inglés
  edad!: number;
}

function validar<T extends object>(clase: new () => T, datos: object, whitelist = false) {
  return validateSync(plainToInstance(clase, datos), { whitelist, forbidNonWhitelisted: whitelist });
}

describe('primerError', () => {
  it('devuelve el mensaje propio y el campo', () => {
    const errores = validar(PedidoDto, { email: 'no-es-email', items: [] });
    expect(primerError(errores)).toEqual({ mensaje: 'El email no es válido', campo: 'email' });
  });

  it('busca el error dentro de las listas y arma la ruta del campo', () => {
    const errores = validar(PedidoDto, { email: 'a@b.com', items: [{ cantidad: 2 }, { cantidad: 0 }] });
    expect(primerError(errores)).toEqual({ mensaje: 'La cantidad mínima es 1', campo: 'items.1.cantidad' });
  });

  it('avisa de un campo que el DTO no declara', () => {
    const errores = validar(ItemDto, { cantidad: 1, precio: 0 }, true);
    expect(primerError(errores)).toEqual({ mensaje: 'El campo "precio" no está permitido', campo: 'precio' });
  });

  it('reemplaza el mensaje en inglés de un decorador sin mensaje propio', () => {
    const errores = validar(SinMensajeDto, { edad: 'diez' });
    expect(primerError(errores)).toEqual({ mensaje: 'El campo "edad" no es válido', campo: 'edad' });
  });
});
