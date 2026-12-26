import {
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsNumber,
  IsString,
  Length,
  Max,
  Min,
} from 'class-validator';
import { EsFecha, SinEspaciosAlrededor } from '../../comun/validadores.js';
import { Moderado } from '../../moderacion/textos.decorators.js';

// Los mismos límites que muestra el formulario del admin
export class PeliculaDto {
  @Moderado()
  @SinEspaciosAlrededor()
  @Length(2, 100, { message: 'El nombre tiene que tener entre 2 y 100 caracteres' })
  @IsString({ message: 'El nombre es obligatorio' })
  nombre!: string;

  @Moderado()
  @SinEspaciosAlrededor()
  @Length(10, 1000, { message: 'La sinopsis tiene que tener entre 10 y 1000 caracteres' })
  @IsString({ message: 'La sinopsis es obligatoria' })
  sinopsis!: string;

  // Tiene que ser una imagen de la galería (lo controla el servicio)
  @Length(1, 500, { message: 'Elegí la imagen del póster' })
  @IsString({ message: 'Elegí la imagen del póster' })
  imagen_url!: string;

  @Max(600, { message: 'La duración no puede pasar los 600 minutos' })
  @Min(1, { message: 'La duración tiene que ser mayor a 0' })
  @IsInt({ message: 'La duración tiene que ser un número entero de minutos' })
  duracion_minutos!: number;

  @IsIn([0, 13, 18], { message: 'La restricción de edad no es válida' })
  restriccion_edad!: number;

  @EsFecha('La fecha de estreno no es válida')
  fecha_estreno!: string;

  @Max(10_000_000, { message: 'El precio de preventa es demasiado alto' })
  @Min(0, { message: 'El precio de preventa no puede ser negativo' })
  @IsNumber({ maxDecimalPlaces: 2 }, { message: 'El precio de preventa tiene que ser un número con hasta 2 decimales' })
  precio_preventa!: number;

  @Max(365, { message: 'La preventa no puede abrir más de 365 días antes' })
  @Min(0, { message: 'Los días de preventa no pueden ser negativos' })
  @IsInt({ message: 'Los días de preventa tienen que ser un número entero' })
  dias_preventa!: number;

  @IsBoolean({ message: 'Falta indicar si está activa' })
  activa!: boolean;

  @IsBoolean({ message: 'Falta indicar si está destacada' })
  destacada!: boolean;

  @IsInt({ each: true, message: 'Algún género no es válido' })
  @ArrayMaxSize(20, { message: 'Son demasiados géneros' })
  @ArrayUnique({ message: 'Hay géneros repetidos' })
  @IsArray({ message: 'Falta la lista de géneros' })
  genero_ids!: number[];
}
