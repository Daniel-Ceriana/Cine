import { ArgumentsHost, Catch, ExceptionFilter, HttpException, HttpStatus, Logger } from '@nestjs/common';
import type { RespuestaError } from '@picture-house/compartido';
import type { Response } from 'express';
import { QueryFailedError } from 'typeorm';

// Mensajes de cada restricción de la base que el usuario puede llegar a ver. La clave es el nombre de la restricción
// en la migración. Lo que no esté acá usa el mensaje genérico de su tipo (ver ERRORES_POSTGRES).
export const MENSAJES_RESTRICCIONES: Record<string, RespuestaError> = {
  usuarios_email_unico: { mensaje: 'Ya hay una cuenta con ese email', campo: 'email' },
  compra_butacas_unica: { mensaje: 'Alguna de las butacas elegidas ya no está disponible' },
  funciones_sin_solapamiento: { mensaje: 'La sala ya tiene otra función en ese horario' },
  salas_numero_unico: { mensaje: 'Ya existe una sala con ese número', campo: 'numero' },
  funciones_sala_id_fkey: { mensaje: 'La sala tiene funciones asociadas. Desactivala en lugar de eliminarla.' },
  categorias_producto_nombre_unico: { mensaje: 'Ya existe una categoría con ese nombre', campo: 'nombre' },
  productos_categoria_id_fkey: { mensaje: 'La categoría tiene productos. Desactivala en lugar de eliminarla.' },
  productos_nombre_por_categoria_unico: { mensaje: 'Ya existe un producto con ese nombre en la categoría', campo: 'nombre' },
  combo_items_producto_id_fkey: { mensaje: 'El producto está en un combo. Sacalo del combo o desactivalo.' },
  combos_nombre_unico: { mensaje: 'Ya existe un combo con ese nombre', campo: 'nombre' },
};

// Códigos de error de Postgres (https://www.postgresql.org/docs/current/errcodes-appendix.html) -> respuesta
const ERRORES_POSTGRES: Record<string, { estado: HttpStatus; mensaje: string }> = {
  '23505': { estado: HttpStatus.CONFLICT, mensaje: 'Ya existe un registro con esos datos' }, // único
  '23503': { estado: HttpStatus.CONFLICT, mensaje: 'No se puede completar: hay datos relacionados' }, // FK
  '23514': { estado: HttpStatus.BAD_REQUEST, mensaje: 'Algún dato no cumple las reglas permitidas' }, // check
  '23P01': { estado: HttpStatus.CONFLICT, mensaje: 'Se superpone con otro registro existente' }, // exclusión
  '23502': { estado: HttpStatus.BAD_REQUEST, mensaje: 'Falta un dato obligatorio' }, // not null
  '22001': { estado: HttpStatus.BAD_REQUEST, mensaje: 'Un texto supera el largo permitido' }, // varchar(n)
  '22P02': { estado: HttpStatus.BAD_REQUEST, mensaje: 'Algún dato tiene un formato inválido' }, // ej. uuid mal escrito
  '40P01': { estado: HttpStatus.CONFLICT, mensaje: 'Otra persona estaba cambiando lo mismo. Probá de nuevo' }, // deadlock
};

// Mensaje por estado HTTP, para los errores que arma Nest solo (ruta inexistente, JSON mal formado...) y que vienen
// en inglés. Los que lanza nuestro código ya traen su `mensaje` en castellano.
const MENSAJES_HTTP: Partial<Record<number, string>> = {
  400: 'El pedido tiene datos inválidos',
  401: 'Tenés que iniciar sesión',
  403: 'No tenés permiso para hacer esto',
  404: 'No se encontró lo que buscabas',
  409: 'El pedido choca con datos existentes',
  413: 'El archivo o los datos enviados son demasiado grandes',
  429: 'Hiciste demasiados pedidos. Esperá un momento y volvé a intentar',
};

const MENSAJE_INESPERADO = 'Ocurrió un error inesperado. Probá de nuevo en un rato';

// Filtro de excepciones global (main.ts): TODO error que se escape de un controlador pasa por acá y sale con la forma
// { mensaje, campo? }. @Catch() sin argumentos = atrapa cualquier cosa, no solo las HttpException.
@Catch()
export class ErroresFilter implements ExceptionFilter {
  private readonly logger = new Logger('Errores');

  catch(excepcion: unknown, host: ArgumentsHost): void {
    const respuesta = host.switchToHttp().getResponse<Response>();
    const [estado, cuerpo] = this.traducir(excepcion);

    // Los 500 son errores nuestros: quedan en el log del servidor con todo el detalle (el usuario no lo ve)
    if (estado >= 500) {
      this.logger.error(excepcion instanceof Error ? excepcion.stack : String(excepcion));
    }
    respuesta.status(estado).json(cuerpo);
  }

  traducir(excepcion: unknown): [number, RespuestaError] {
    // 1) Lanzada por Nest o por nuestro código. Convención: nuestro código lanza con un objeto { mensaje, campo? },
    //    por ejemplo `throw new NotFoundException({ mensaje: 'La película no existe' })`.
    if (excepcion instanceof HttpException) {
      const estado = excepcion.getStatus();
      const cuerpo = excepcion.getResponse();
      if (typeof cuerpo === 'object' && cuerpo !== null && 'mensaje' in cuerpo) {
        return [estado, cuerpo as RespuestaError];
      }
      return [estado, { mensaje: MENSAJES_HTTP[estado] ?? MENSAJE_INESPERADO }];
    }

    // 2) La base rechazó la operación: una restricción hizo su trabajo de "última garantía"
    if (excepcion instanceof QueryFailedError) {
      const { code, constraint } = excepcion.driverError as { code?: string; constraint?: string };
      const conocida = constraint ? MENSAJES_RESTRICCIONES[constraint] : undefined;
      const tipo = code ? ERRORES_POSTGRES[code] : undefined;
      if (tipo) {
        return [tipo.estado, conocida ?? { mensaje: tipo.mensaje }];
      }
    }

    // 3) Cualquier otra cosa es un error de programación o de infraestructura
    return [HttpStatus.INTERNAL_SERVER_ERROR, { mensaje: MENSAJE_INESPERADO }];
  }
}
