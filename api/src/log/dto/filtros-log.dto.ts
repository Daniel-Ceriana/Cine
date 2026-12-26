import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsUUID, Max, MaxLength, Min } from 'class-validator';
import { PeriodoDto } from '../../comun/dto/periodo.dto.js';

// Los filtros que faltan valen "todos"
export class FiltrosLogDto extends PeriodoDto {
  @IsOptional()
  @IsUUID(undefined, { message: 'La cuenta no es válida' })
  usuario_id?: string;

  // Una acción o una entidad que no existe no encuentra nada: no hace falta repetir acá la lista
  @IsOptional()
  @MaxLength(20, { message: 'La acción no es válida' })
  accion?: string;

  @IsOptional()
  @MaxLength(20, { message: 'La entidad no es válida' })
  entidad?: string;

  // Cuántos renglones ya se mostraron ("Cargar más")
  @IsOptional()
  @Type(() => Number)
  @Min(0, { message: 'La página no es válida' })
  @IsInt({ message: 'La página no es válida' })
  saltear: number = 0;

  @IsOptional()
  @Type(() => Number)
  @Max(100, { message: 'Se pueden pedir hasta 100 renglones por vez' })
  @Min(1, { message: 'Se pide al menos un renglón' })
  @IsInt({ message: 'La cantidad no es válida' })
  cantidad: number = 50;
}
