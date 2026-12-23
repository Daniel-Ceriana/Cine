import { ApiProperty } from '@nestjs/swagger';
import type { Rol } from '@picture-house/compartido';
import { IsIn } from 'class-validator';
import { ROLES } from '../roles.js';

export class CambiarRolDto {
  @ApiProperty({ enum: ROLES, description: '"cliente" le quita el acceso de personal' })
  @IsIn(ROLES, { message: 'El rol no existe' })
  rol!: Rol;
}
