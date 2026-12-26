import { IsInt, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';
import { SinEspaciosAlrededor } from '../../comun/validadores.js';
import { Moderado } from '../../moderacion/textos.decorators.js';

const ESTRELLAS = 'Elegí de 1 a 5 estrellas';

export class ReseniaDto {
  @Max(5, { message: ESTRELLAS })
  @Min(1, { message: ESTRELLAS })
  @IsInt({ message: ESTRELLAS })
  estrellas!: number;

  @Moderado()
  @MaxLength(300, { message: 'El comentario puede tener hasta 300 caracteres' })
  @IsString({ message: 'El comentario no es válido' })
  @SinEspaciosAlrededor()
  @IsOptional()
  comentario?: string | null;
}
