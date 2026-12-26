import { IsBoolean, IsInt, IsNumber, IsOptional, IsString, Length, Max, Min } from 'class-validator';
import { SinEspaciosAlrededor } from '../../comun/validadores.js';
import { Moderado } from '../../moderacion/textos.decorators.js';

const EDAD = 'La edad tiene que ser un número entero entre 0 y 120';

// El tipo no viaja: los que se crean son siempre por edad, y el de primera compra ya existe
export class CuponDto {
  @Moderado()
  @SinEspaciosAlrededor()
  @Length(1, 100, { message: 'El nombre tiene que tener entre 1 y 100 caracteres' })
  @IsString({ message: 'El nombre es obligatorio' })
  nombre!: string;

  @Max(100, { message: 'El descuento no puede pasar el 100 %' })
  @Min(0.01, { message: 'El descuento tiene que ser mayor a 0' })
  @IsNumber({ maxDecimalPlaces: 2 }, { message: 'El descuento tiene que ser un número con hasta 2 decimales' })
  porcentaje!: number;

  @IsOptional() // el de primera compra no usa edades
  @Max(120, { message: EDAD })
  @Min(0, { message: EDAD })
  @IsInt({ message: EDAD })
  edad_min?: number | null;

  @IsOptional() // null = sin tope
  @Max(120, { message: EDAD })
  @Min(0, { message: EDAD })
  @IsInt({ message: EDAD })
  edad_max?: number | null;

  @IsBoolean({ message: 'Falta indicar si está activo' })
  activo!: boolean;
}
