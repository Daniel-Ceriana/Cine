import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayNotEmpty,
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { SinEspaciosAlrededor } from '../../comun/validadores.js';
import { Moderado } from '../../moderacion/textos.decorators.js';

class ComboItemDto {
  @IsUUID(undefined, { message: 'Alguno de los productos elegidos no es válido' })
  producto_id!: string;

  @Max(50, { message: 'La cantidad de cada producto puede ser de hasta 50' })
  @Min(1, { message: 'La cantidad de cada producto tiene que ser 1 o más' })
  @IsInt({ message: 'La cantidad de cada producto tiene que ser un número entero' })
  cantidad!: number;
}

export class ComboDto {
  @Moderado()
  @SinEspaciosAlrededor()
  @Length(2, 100, { message: 'El nombre tiene que tener entre 2 y 100 caracteres' })
  @IsString({ message: 'El nombre es obligatorio' })
  nombre!: string;

  @IsOptional() // sin descripción: null
  @Moderado()
  @SinEspaciosAlrededor()
  @MaxLength(300, { message: 'La descripción puede tener hasta 300 caracteres' })
  @IsString({ message: 'La descripción tiene que ser un texto' })
  descripcion?: string | null;

  @Max(10_000_000, { message: 'El precio es demasiado alto' })
  @Min(0.01, { message: 'El precio tiene que ser mayor a 0' })
  @IsNumber({ maxDecimalPlaces: 2 }, { message: 'El precio tiene que ser un número con hasta 2 decimales' })
  precio!: number;

  // Tiene que ser una imagen de la galería (lo controla el servicio)
  @Length(1, 500, { message: 'Elegí una imagen' })
  @IsString({ message: 'Elegí una imagen' })
  imagen_url!: string;

  @IsBoolean({ message: 'Falta indicar si está activo' })
  activo!: boolean;

  @IsBoolean({ message: 'Falta indicar si está destacado' })
  destacado!: boolean;

  // Una lista de objetos: @Type convierte cada uno en un ComboItemDto y @ValidateNested revisa también sus decoradores. Sin eso,
  // los renglones entrarían sin controlar
  @ValidateNested({ each: true })
  @Type(() => ComboItemDto)
  @ArrayMaxSize(20, { message: 'Son demasiados productos para un combo' })
  @ArrayUnique((i: ComboItemDto) => i?.producto_id, {
    message: 'Hay productos repetidos en el combo',
  })
  @ArrayNotEmpty({ message: 'El combo tiene que incluir al menos un producto' })
  @IsArray({ message: 'Falta la lista de productos' })
  items!: ComboItemDto[];
}
