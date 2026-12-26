import type { CarpetaImagen } from '@picture-house/compartido';
import { IsIn } from 'class-validator';

export class CarpetaDto {
  @IsIn(['peliculas', 'productos', 'combos'], { message: 'La carpeta no es válida' })
  carpeta!: CarpetaImagen;
}
