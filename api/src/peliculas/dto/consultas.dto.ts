import { Type } from 'class-transformer';
import { IsInt, IsOptional, Max, Min } from 'class-validator';
import { EsFecha } from '../../comun/validadores.js';

// En una dirección todo llega como texto ('30'): @Type lo pasa a número antes de validar. Si falta, queda el valor por defecto.
export class MasVendidasDto {
  @IsOptional()
  @Type(() => Number)
  @Max(365, { message: 'Se pueden contar hasta 365 días' })
  @Min(1, { message: 'Los días tienen que ser 1 o más' })
  @IsInt({ message: 'Los días tienen que ser un número entero' })
  dias: number = 30;

  @IsOptional()
  @Type(() => Number)
  @Max(20, { message: 'Se pueden pedir hasta 20 películas' })
  @Min(1, { message: 'El límite tiene que ser 1 o más' })
  @IsInt({ message: 'El límite tiene que ser un número entero' })
  limite: number = 3;
}

export class PostergacionDto {
  @EsFecha('La fecha no es válida')
  fecha!: string;
}
