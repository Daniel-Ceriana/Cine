import { Injectable, NestMiddleware } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';
import { DemoService } from './demo.service.js';

export const ENCABEZADO_DEMO = 'X-Demo';

// Un middleware corre antes que todo lo demás (guards incluidos), así que el encabezado va también en los errores. Hace falta
// justo ahí: después de un reinicio, lo que alguien tenía abierto empieza a dar 404 o 401. La web lo compara con el anterior y
// se entera sin preguntar cada tanto, que mantendría despierto al servidor.
@Injectable()
export class DemoMiddleware implements NestMiddleware {
  constructor(private readonly demo: DemoService) {}

  use(_pedido: Request, respuesta: Response, siguiente: NextFunction): void {
    const huella = this.demo.huella();
    if (huella) respuesta.setHeader(ENCABEZADO_DEMO, huella);
    siguiente();
  }
}
