import type { AlcanceModificar, FormatoSala, IdiomaFuncion } from '@picture-house/compartido';
import {
  ArrayMaxSize,
  ArrayNotEmpty,
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsIn,
  IsNumber,
  IsOptional,
  IsUUID,
  Matches,
  Max,
  Min,
} from 'class-validator';
import { EsFecha, HORA } from '../../comun/validadores.js';
import { FORMATOS } from '../../salas/formatos.js';

const MENSAJE_HORA = 'El horario tiene que ser HH:mm, en múltiplos de 5 minutos';

// Lo que comparten crear y modificar
class DatosFuncionDto {
  @IsUUID(undefined, { message: 'Elegí una película' })
  pelicula_id!: string;

  // El admin elige el formato; la sala la busca el servidor
  @IsIn(FORMATOS, { message: 'El formato no es válido' })
  formato!: FormatoSala;

  @IsIn(['castellano', 'subtitulada'], { message: 'El idioma no es válido' })
  idioma!: IdiomaFuncion;

  @Max(10_000_000, { message: 'El precio es demasiado alto' })
  @Min(0.01, { message: 'El precio tiene que ser mayor a 0' })
  @IsNumber({ maxDecimalPlaces: 2 }, { message: 'El precio tiene que ser un número con hasta 2 decimales' })
  precio_base!: number;

  @IsBoolean({ message: 'Falta indicar si tiene preventa' })
  con_preventa!: boolean;

  @EsFecha('Algún día no es una fecha válida', true)
  @ArrayMaxSize(90, { message: 'Se pueden elegir hasta 90 días por vez' })
  @ArrayUnique({ message: 'Hay días repetidos' })
  @ArrayNotEmpty({ message: 'Marcá al menos un día' })
  @IsArray({ message: 'Marcá al menos un día' })
  fechas!: string[]; // 'YYYY-MM-DD', en hora argentina
}

export class CrearFuncionesDto extends DatosFuncionDto {
  @Matches(HORA, { each: true, message: MENSAJE_HORA })
  @ArrayMaxSize(20, { message: 'Se pueden cargar hasta 20 horarios por vez' })
  @ArrayUnique({ message: 'Hay horarios repetidos' })
  @ArrayNotEmpty({ message: 'Agregá al menos un horario' })
  @IsArray({ message: 'Agregá al menos un horario' })
  horas!: string[];
}

export class ModificarFuncionesDto extends DatosFuncionDto {
  @IsIn(['una', 'siguientes'], { message: 'Falta indicar si se cambia una función o también las siguientes' })
  alcance!: AlcanceModificar;

  @Matches(HORA, { message: MENSAJE_HORA })
  hora!: string;
}

export class ResumenCancelacionDto {
  @IsUUID(undefined, { each: true, message: 'Alguna función no es válida' })
  @ArrayMaxSize(500, { message: 'Son demasiadas funciones' })
  @ArrayNotEmpty({ message: 'Falta indicar las funciones' })
  @IsArray({ message: 'Falta indicar las funciones' })
  ids!: string[];
}

export class FiltroFuncionesDto {
  @IsOptional()
  @IsUUID(undefined, { message: 'La película no es válida' })
  pelicula_id?: string;
}
