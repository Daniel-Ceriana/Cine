import type { ComboElegido, EleccionCompra, ProductoElegido } from '@picture-house/compartido';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayNotEmpty,
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsEmail,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { NormalizarEmail } from '../../auth/dto/normalizar-email.js';
import { SinEspaciosAlrededor } from '../../comun/validadores.js';
import { SinInsultos } from '../../moderacion/textos.decorators.js';

// Cuántas butacas y unidades se permiten lo decide el admin en la configuración, y lo controla el servicio. Los topes de acá solo
// evitan procesar un pedido absurdo.
const CANTIDAD = 'La cantidad tiene que ser un número entero, 1 o más';

export class ButacasDto {
  @Matches(/^[A-Z]\d{1,2}$/, { each: true, message: 'Alguna de las butacas elegidas no existe' })
  @ArrayMaxSize(50, { message: 'Son demasiadas butacas' })
  @ArrayUnique({ message: 'Hay butacas repetidas en el pedido' })
  @ArrayNotEmpty({ message: 'Elegí al menos una butaca' })
  @IsArray({ message: 'Elegí al menos una butaca' })
  butacas!: string[];
}

export class ReservarDto extends ButacasDto {
  @IsUUID(undefined, { message: 'La función no es válida' })
  funcion_id!: string;
}

class ProductoElegidoDto implements ProductoElegido {
  @IsUUID(undefined, { message: 'Alguno de los productos no es válido' })
  producto_id!: string;

  @Max(100, { message: CANTIDAD })
  @Min(1, { message: CANTIDAD })
  @IsInt({ message: CANTIDAD })
  cantidad!: number;
}

class ComboElegidoDto implements ComboElegido {
  @IsUUID(undefined, { message: 'Alguno de los combos no es válido' })
  combo_id!: string;

  @Max(100, { message: CANTIDAD })
  @Min(1, { message: CANTIDAD })
  @IsInt({ message: CANTIDAD })
  cantidad!: number;
}

class PuntosAManoDto {
  @Max(50, { message: 'La cantidad de entradas no es válida' })
  @Min(0, { message: 'La cantidad de entradas no es válida' })
  @IsInt({ message: 'La cantidad de entradas no es válida' })
  entradas!: number;

  @ValidateNested({ each: true })
  @Type(() => ProductoElegidoDto)
  @ArrayMaxSize(50, { message: 'Son demasiados productos' })
  @ArrayUnique((p: ProductoElegidoDto) => p?.producto_id, { message: 'Hay productos repetidos' })
  @IsArray({ message: 'Falta la lista de productos' })
  productos!: ProductoElegidoDto[];
}

export class EleccionDto implements EleccionCompra {
  @ValidateNested({ each: true })
  @Type(() => ProductoElegidoDto)
  @ArrayMaxSize(50, { message: 'Son demasiados productos' })
  @ArrayUnique((p: ProductoElegidoDto) => p?.producto_id, { message: 'Hay productos repetidos' })
  @IsArray({ message: 'Falta la lista de productos' })
  productos!: ProductoElegidoDto[];

  @ValidateNested({ each: true })
  @Type(() => ComboElegidoDto)
  @ArrayMaxSize(50, { message: 'Son demasiados combos' })
  @ArrayUnique((c: ComboElegidoDto) => c?.combo_id, { message: 'Hay combos repetidos' })
  @IsArray({ message: 'Falta la lista de combos' })
  combos!: ComboElegidoDto[];

  @IsBoolean({ message: 'Falta indicar si se usan los puntos' })
  usar_puntos!: boolean;

  // null = lo elige el servidor
  @IsOptional()
  @ValidateNested()
  @Type(() => PuntosAManoDto)
  puntos_a_mano!: PuntosAManoDto | null;

  @IsBoolean({ message: 'Falta indicar si se usa el crédito' })
  usar_credito!: boolean;
}

export class CalcularDto extends ReservarDto {
  @IsOptional() // sin esto se calculan solo las entradas
  @ValidateNested()
  @Type(() => EleccionDto)
  eleccion?: EleccionDto;
}

export class PagarDto {
  // La `huella` del último cálculo que vio quien compra
  @Length(1, 64, { message: 'Falta la cuenta que se está pagando' })
  @IsString({ message: 'Falta la cuenta que se está pagando' })
  huella!: string;

  // Los tres que siguen son para quien compra sin cuenta: con cuenta se usan los de la cuenta. Si faltan, lo dice el servicio
  @IsOptional()
  @SinInsultos()
  @SinEspaciosAlrededor()
  @Length(1, 200, { message: 'El nombre tiene que tener entre 1 y 200 caracteres' })
  @IsString({ message: 'El nombre no es válido' })
  nombre?: string;

  @IsOptional()
  @NormalizarEmail()
  @MaxLength(254, { message: 'El email es demasiado largo' })
  @IsEmail({}, { message: 'El email no es válido' })
  email?: string;

  @IsOptional()
  @IsBoolean({ message: 'La declaración de edad no es válida' })
  mayor_declarado?: boolean;
}

export class BuscarEntradaDto {
  @Length(1, 30, { message: 'Ingresá el código de tu entrada' })
  @IsString({ message: 'Ingresá el código de tu entrada' })
  codigo!: string;

  @NormalizarEmail()
  @Length(1, 254, { message: 'Ingresá el email con el que compraste' })
  @IsString({ message: 'Ingresá el email con el que compraste' })
  email!: string;
}
