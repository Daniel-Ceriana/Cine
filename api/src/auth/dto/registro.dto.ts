import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsEmail, IsString, Length, Matches, MaxLength, ValidateBy } from 'class-validator';
import { edad, esFechaReal } from '../../comun/fechas-ar.js';
import { NormalizarEmail } from './normalizar-email.js';

// Los menores pueden registrarse; la restricción de edad de cada película se controla al comprar
export const EDAD_MINIMA_REGISTRO = 10;
const EDAD_MAXIMA = 120;

const SOLO_LETRAS = /^[\p{L}\s'-]+$/u;
const SinEspaciosAlrededor = () =>
  Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value));

// Decorador de validación propio: class-validator no trae uno para "una fecha de nacimiento razonable"
function EsFechaDeNacimiento() {
  return ValidateBy({
    name: 'esFechaDeNacimiento',
    validator: {
      validate: (valor: unknown) =>
        typeof valor === 'string' &&
        esFechaReal(valor) &&
        edad(valor) >= EDAD_MINIMA_REGISTRO &&
        edad(valor) <= EDAD_MAXIMA,
      defaultMessage: (datos) => {
        const valor: unknown = datos?.value;
        if (typeof valor !== 'string' || !esFechaReal(valor) || edad(valor) > EDAD_MAXIMA) {
          return 'La fecha de nacimiento no es válida';
        }
        if (edad(valor) < 0) return 'La fecha no puede ser futura';
        return `Tenés que tener al menos ${EDAD_MINIMA_REGISTRO} años para registrarte`;
      },
    },
  });
}

// Un DTO (Data Transfer Object) describe los datos que acepta una ruta. El ValidationPipe global (configurar-app.ts)
// convierte el JSON en una instancia de esta clase, corre los decoradores y rechaza lo que no cumple o lo que sobra:
// por eso nadie puede mandar "rol": "admin" al registrarse.
export class RegistroDto {
  @ApiProperty({ example: 'Ana' })
  @SinEspaciosAlrededor()
  @Matches(SOLO_LETRAS, { message: 'El nombre solo puede tener letras' })
  @Length(2, 50, { message: 'El nombre tiene que tener entre 2 y 50 letras' })
  @IsString({ message: 'El nombre es obligatorio' })
  nombre!: string;

  @ApiProperty({ example: 'Pérez' })
  @SinEspaciosAlrededor()
  @Matches(SOLO_LETRAS, { message: 'El apellido solo puede tener letras' })
  @Length(2, 50, { message: 'El apellido tiene que tener entre 2 y 50 letras' })
  @IsString({ message: 'El apellido es obligatorio' })
  apellido!: string;

  @ApiProperty({ example: '1995-04-20' })
  @EsFechaDeNacimiento()
  fecha_nacimiento!: string;

  @ApiProperty({ example: 'ana@example.com' })
  @NormalizarEmail()
  @MaxLength(254, { message: 'El email es demasiado largo' })
  @IsEmail({}, { message: 'El email no es válido' })
  email!: string;

  // Sin exigir símbolos ni mayúsculas: lo que hace fuerte a una contraseña es el largo. El tope evita que alguien mande
  // un texto enorme para tener al servidor ocupado calculando el hash.
  @ApiProperty({ example: 'una clave larga', minLength: 8, maxLength: 128 })
  @Length(8, 128, { message: 'La contraseña tiene que tener entre 8 y 128 caracteres' })
  @IsString({ message: 'La contraseña es obligatoria' })
  password!: string;
}
