import { IsBoolean, IsInt, IsNumber, IsOptional, IsString, IsUUID, Length, Max, MaxLength, Min } from 'class-validator';
import { SinEspaciosAlrededor } from '../../comun/validadores.js';
import { Moderado } from '../../moderacion/textos.decorators.js';

// El orden no viaja acá: uno nuevo va al final de su categoría y se mueve con PUT /admin/productos/orden
export class ProductoDto {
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

  @IsOptional() // null = no se puede canjear
  @Max(10_000_000, { message: 'El costo en puntos es demasiado alto' })
  @Min(1, { message: 'El costo en puntos tiene que ser mayor a 0' })
  @IsInt({ message: 'El costo en puntos tiene que ser un número entero' })
  costo_puntos?: number | null;

  @IsUUID(undefined, { message: 'Elegí una categoría' })
  categoria_id!: string;

  // Tiene que ser una imagen de la galería (lo controla el servicio)
  @Length(1, 500, { message: 'Elegí una imagen' })
  @IsString({ message: 'Elegí una imagen' })
  imagen_url!: string;

  @IsBoolean({ message: 'Falta indicar si está activo' })
  activo!: boolean;
}
