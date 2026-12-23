import { ApiProperty } from '@nestjs/swagger';
import { IsEmail } from 'class-validator';
import { NormalizarEmail } from '../../auth/dto/normalizar-email.js';

export class BuscarCuentaDto {
  @ApiProperty({ example: 'ana@example.com' })
  @NormalizarEmail()
  @IsEmail({}, { message: 'El email no es válido' })
  email!: string;
}
