import { ApiProperty } from '@nestjs/swagger';
import type { Rol } from '@picture-house/compartido';
import { IsIn } from 'class-validator';
import { ROLES } from '../../usuarios/roles.js';

export class AccesoRapidoDto {
  @ApiProperty({ enum: ROLES })
  @IsIn(ROLES, { message: 'El rol no existe' })
  rol!: Rol;
}
