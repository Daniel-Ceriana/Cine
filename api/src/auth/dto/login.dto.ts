import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';
import { NormalizarEmail } from './normalizar-email.js';

// A propósito no repite las reglas del registro: decir "la contraseña tiene menos de 8 caracteres" al ingresar no ayuda.
// Los topes de largo sí van, para no calcular el hash de un texto enorme.
export class LoginDto {
  @ApiProperty({ example: 'ana@example.com' })
  @NormalizarEmail()
  @MaxLength(254, { message: 'El email es demasiado largo' })
  @IsNotEmpty({ message: 'El email es obligatorio' })
  @IsString({ message: 'El email es obligatorio' })
  email!: string;

  @ApiProperty({ example: 'una clave larga' })
  @MaxLength(128, { message: 'La contraseña es demasiado larga' })
  @IsNotEmpty({ message: 'La contraseña es obligatoria' })
  @IsString({ message: 'La contraseña es obligatoria' })
  password!: string;
}
