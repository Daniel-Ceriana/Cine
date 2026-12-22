import { BadRequestException, ValidationError, ValidationPipeOptions } from '@nestjs/common';
import type { RespuestaError } from '@picture-house/compartido';

// Opciones del ValidationPipe global (main.ts). El pipe revisa cada body/query contra su DTO (class-validator)
// ANTES de que llegue al controlador; si algo no cumple, el controlador ni se ejecuta.
export const opcionesValidacion: ValidationPipeOptions = {
  whitelist: true, // borra los campos que el DTO no declara...
  forbidNonWhitelisted: true, // ...y además avisa con un error, así un campo mal escrito no pasa en silencio
  transform: true, // convierte el JSON en una instancia del DTO (y "5" en 5 cuando el tipo es number)
  exceptionFactory: (errores) => new BadRequestException(primerError(errores)),
};

// Se devuelve UN error, el primero, con el nombre del campo: igual que el resumen "Falta completar" de la web, el
// usuario corrige de a uno. Convención: cada decorador de un DTO lleva su mensaje en castellano
// (por ejemplo `@IsEmail({}, { message: 'El email no es válido' })`); si alguno se olvida, sale el genérico de abajo.
export function primerError(errores: ValidationError[], prefijo = ''): RespuestaError {
  const error = errores[0];
  const campo = prefijo + error.property;

  // Un objeto o lista adentro del DTO (por ejemplo, los items de una compra): el error está en sus hijos
  if (!error.constraints && error.children?.length) {
    return primerError(error.children, `${campo}.`);
  }

  const [tipo, mensaje] = Object.entries(error.constraints ?? {})[0] ?? [];
  if (tipo === 'whitelistValidation') {
    return { mensaje: `El campo "${campo}" no está permitido`, campo };
  }
  // Los mensajes por defecto de class-validator están en inglés y empiezan con el nombre del campo
  if (!mensaje || mensaje.startsWith(error.property)) {
    return { mensaje: `El campo "${campo}" no es válido`, campo };
  }
  return { mensaje, campo };
}
