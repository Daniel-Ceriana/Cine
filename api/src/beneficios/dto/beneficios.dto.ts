import { IsBoolean, IsInt, Max, Min } from 'class-validator';

export class RecompensaDto {
  @Max(10_000_000, { message: 'El costo en puntos es demasiado alto' })
  @Min(1, { message: 'El costo en puntos tiene que ser mayor a 0' })
  @IsInt({ message: 'El costo en puntos tiene que ser un número entero' })
  costo_puntos!: number;

  @IsBoolean({ message: 'Falta indicar si está activa' })
  activa!: boolean;
}

export class Promocion2x1Dto {
  @IsBoolean({ message: 'Falta indicar si está activa' })
  activa!: boolean;
}
