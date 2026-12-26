// class-transformer lee el tipo de cada propiedad (para convertir PORT a número) con reflect-metadata. Dentro de la
// API ya lo carga Nest, pero este archivo también se usa solo (data-source.ts y las pruebas), así que lo importa él.
import 'reflect-metadata';
import { plainToInstance, Transform } from 'class-transformer';
import {
  IsEmail,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Length,
  Matches,
  Max,
  Min,
  MinLength,
  validateSync,
} from 'class-validator';

// "PROPIETARIO_EMAIL=" (sin nada después del igual) llega como texto vacío: se trata como si no estuviera
const VacioComoAusente = () => Transform(({ value }) => (value === '' ? undefined : value));

// Las variables de entorno que necesita la API. Se leen de api/.env en local y de la configuración de Render en
// producción. Si falta una obligatoria o tiene un valor inválido, la API NO arranca y dice cuál es: es mejor que
// falle al iniciar que a mitad de un pedido.
export class VariablesEntorno {
  // Render elige el puerto y lo pasa en PORT; en local se usa el 3000
  @IsInt({ message: 'PORT tiene que ser un número entero' })
  @Min(1, { message: 'PORT tiene que estar entre 1 y 65535' })
  @Max(65535, { message: 'PORT tiene que estar entre 1 y 65535' })
  PORT: number = 3000;

  // Dirección completa de Postgres: postgres://usuario:contraseña@servidor:puerto/base
  @IsString({ message: 'Falta DATABASE_URL (la dirección de la base de datos)' })
  @IsNotEmpty({ message: 'Falta DATABASE_URL (la dirección de la base de datos)' })
  DATABASE_URL!: string;

  // Clave con la que se firman los tokens cortos: quien la tenga puede fabricar un token de cualquier usuario.
  // Se genera una por entorno (ver .env.example). Cambiarla invalida los tokens cortos ya entregados.
  @IsString({ message: 'Falta JWT_SECRET (la clave que firma los tokens de sesión)' })
  @MinLength(32, { message: 'JWT_SECRET tiene que tener 32 caracteres o más' })
  JWT_SECRET!: string;

  // Dónde está corriendo. En producción la cookie de sesión solo viaja por HTTPS. Si falta se toma "produccion": un
  // olvido deja el modo más seguro, no el más flojo.
  @IsIn(['local', 'produccion'], { message: 'ENTORNO tiene que ser "local" o "produccion"' })
  ENTORNO: 'local' | 'produccion' = 'produccion';

  // La misma que tiene Vercel: así la API reconoce los pedidos que pasaron por la web (auth/ip-del-pedido.ts). Opcional: sin ella
  // anda todo, pero quienes entran por la web comparten el límite de pedidos.
  @VacioComoAusente()
  @IsOptional()
  @MinLength(32, { message: 'CLAVE_PROXY tiene que tener 32 caracteres o más' })
  @IsString()
  CLAVE_PROXY?: string;

  // Botones para entrar sin contraseña con las cuentas demo. Es "si"/"no" y no true/false porque en process.env todo
  // es texto, y al convertirlo a boolean el texto "false" da true.
  @IsIn(['si', 'no'], { message: 'ACCESO_RAPIDO tiene que ser "si" o "no"' })
  ACCESO_RAPIDO: 'si' | 'no' = 'no';

  // Demo pública: la API VACÍA la base y carga los datos originales cada tanto (demo/demo.service.ts). Si falta es "no": para que
  // se borre algo hay que pedirlo a propósito.
  @IsIn(['si', 'no'], { message: 'MODO_DEMO tiene que ser "si" o "no"' })
  MODO_DEMO: 'si' | 'no' = 'no';

  // Cuenta del propietario: la crea o actualiza la API al arrancar (auth/cuentas-iniciales.service.ts)
  @VacioComoAusente()
  @IsOptional()
  @IsEmail({}, { message: 'PROPIETARIO_EMAIL no es un email válido' })
  PROPIETARIO_EMAIL?: string;

  @VacioComoAusente()
  @IsOptional()
  @Length(12, 128, { message: 'PROPIETARIO_PASSWORD tiene que tener entre 12 y 128 caracteres' })
  PROPIETARIO_PASSWORD?: string;

  // Cuenta de Cloudinary, en un solo dato. Opcional: sin ella anda todo menos subir imágenes.
  // El mensaje no muestra el valor, porque adentro está el secreto.
  @VacioComoAusente()
  @IsOptional()
  @Matches(/^cloudinary:\/\/[^:@/\s]+:[^:@/\s]+@[^:@/?\s]+$/, {
    message: 'CLOUDINARY_URL tiene que tener la forma cloudinary://clave:secreto@nombre',
  })
  CLOUDINARY_URL?: string;

  // Moderación de textos con OpenAI. Opcional: sin ella se revisan solo con la lista de palabras (moderacion/)
  @VacioComoAusente()
  @IsOptional()
  @IsString()
  OPENAI_API_KEY?: string;
}

// La llama @nestjs/config al arrancar (y el archivo de la base para los comandos de migración) con todo lo que hay en
// process.env. Devuelve las variables ya convertidas (PORT como número) o lanza un error con la lista de problemas.
export function validarVariables(variables: Record<string, unknown>): VariablesEntorno {
  const convertidas = plainToInstance(VariablesEntorno, variables, {
    enableImplicitConversion: true, // "3000" -> 3000
  });
  const errores = validateSync(convertidas, { skipMissingProperties: false });

  if (errores.length > 0) {
    const problemas = errores.flatMap((e) => Object.values(e.constraints ?? {}));
    throw new Error(`Configuración inválida en las variables de entorno:\n - ${problemas.join('\n - ')}`);
  }
  return convertidas;
}
