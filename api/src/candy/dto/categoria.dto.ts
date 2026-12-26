import { IsBoolean, IsString, Length } from 'class-validator';
import { SinEspaciosAlrededor } from '../../comun/validadores.js';
import { Moderado } from '../../moderacion/textos.decorators.js';

export class CategoriaDto {
  @Moderado()
  @SinEspaciosAlrededor()
  @Length(1, 50, { message: 'El nombre tiene que tener entre 1 y 50 caracteres' })
  @IsString({ message: 'El nombre es obligatorio' })
  nombre!: string;

  @IsBoolean({ message: 'Falta indicar si está activa' })
  activa!: boolean;
}
