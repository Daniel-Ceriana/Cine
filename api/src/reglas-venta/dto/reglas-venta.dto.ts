import { Type } from 'class-transformer';
import { ArrayNotEmpty, ArrayUnique, IsArray, IsIn, IsNumber, ValidateNested } from 'class-validator';
import { LIMITES } from '../limites.js';

class ValorDto {
  @IsIn(Object.keys(LIMITES), { message: 'Esa opción de configuración no existe' })
  clave!: string;

  @IsNumber({ maxDecimalPlaces: 2 }, { message: 'El valor tiene que ser un número con hasta 2 decimales' })
  valor!: number;
}

export class GuardarReglasDto {
  // Una lista de objetos: @Type dice qué clase es cada uno y @ValidateNested revisa también sus decoradores
  @ValidateNested({ each: true })
  @Type(() => ValorDto)
  @ArrayUnique((v: ValorDto) => v?.clave, { message: 'Hay opciones repetidas' })
  @ArrayNotEmpty({ message: 'No hay nada para guardar' })
  @IsArray({ message: 'Falta la lista de valores' })
  valores!: ValorDto[];
}
