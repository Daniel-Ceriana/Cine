import { HttpErrorResponse } from '@angular/common/http';
import type { MotivoError, RespuestaError } from '@picture-house/compartido';

// Un error de la API listo para mostrar. Las pantallas ya usan `e.message`, así que no hay que tocarlas.
export class ErrorApi extends Error {
  constructor(
    mensaje: string,
    readonly estado: number, // 401, 404... (0 = no hubo respuesta)
    readonly campo?: string, // el dato del formulario que falló, si es uno puntual
    readonly motivo?: MotivoError, // por qué falló, cuando la pantalla tiene que hacer algo distinto según el caso
    readonly butacas?: string[], // las que ya no están disponibles
  ) {
    super(mensaje);
  }

  static desde(error: HttpErrorResponse): ErrorApi {
    if (error.status === 0) return new ErrorApi('No se pudo conectar con el servidor. Revisá tu conexión e intentá de nuevo.', 0);

    // Si contesta un intermediario (Vercel, Render o el proxy local) y no la API, el cuerpo no tiene nuestro formato
    const cuerpo = error.error as Partial<RespuestaError> | null;
    const mensaje = cuerpo?.mensaje ?? 'El servidor no respondió bien. Probá de nuevo en un rato.';
    return new ErrorApi(mensaje, error.status, cuerpo?.campo, cuerpo?.motivo, cuerpo?.butacas);
  }
}
