// class-transformer lee el tipo de cada propiedad (para convertir PORT a número) con reflect-metadata. Dentro de la
// API ya lo carga Nest, pero este archivo también se usa solo (data-source.ts y las pruebas), así que lo importa él.
import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { IsInt, IsNotEmpty, IsOptional, IsString, Max, Min, validateSync } from 'class-validator';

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

  // Moderación de textos (P5g): todavía no se usa, por eso es opcional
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
