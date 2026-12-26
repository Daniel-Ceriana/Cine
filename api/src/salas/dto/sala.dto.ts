import type { FormatoSala } from '@picture-house/compartido';
import { IsBoolean, IsIn, IsInt, IsString, Length, Max, Min } from 'class-validator';
import { SinEspaciosAlrededor } from '../../comun/validadores.js';
import { Moderado } from '../../moderacion/textos.decorators.js';
import { FORMATOS } from '../formatos.js';

export class SalaDto {
  @Max(9999, { message: 'El número de sala es demasiado grande' })
  @Min(1, { message: 'El número de sala tiene que ser mayor a 0' })
  @IsInt({ message: 'El número de sala tiene que ser un entero' })
  numero!: number;

  @Moderado()
  @SinEspaciosAlrededor()
  @Length(2, 50, { message: 'El nombre tiene que tener entre 2 y 50 caracteres' })
  @IsString({ message: 'El nombre es obligatorio' })
  nombre!: string;

  @IsIn(FORMATOS, { message: 'El formato no es válido' })
  formato!: FormatoSala;

  @IsBoolean({ message: 'Falta indicar si está activa' })
  activa!: boolean;
}
