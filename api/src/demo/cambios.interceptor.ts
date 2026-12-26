import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import { Observable, tap } from 'rxjs';
import { DemoService } from './demo.service.js';
import { CLAVE_SIN_CAMBIOS } from './sin-cambios.decorator.js';

// Un interceptor envuelve al controlador: corre antes y después de él. Este mira si el pedido cambió algo y se lo avisa a la demo.
// Es global (APP_INTERCEPTOR), así que las rutas nuevas quedan incluidas sin tener que acordarse.
@Injectable()
export class CambiosInterceptor implements NestInterceptor {
  constructor(
    private readonly demo: DemoService,
    private readonly reflector: Reflector,
  ) {}

  intercept(contexto: ExecutionContext, siguiente: CallHandler): Observable<unknown> {
    const { method } = contexto.switchToHttp().getRequest<Request>();
    if (method === 'GET' || this.reflector.get<boolean>(CLAVE_SIN_CAMBIOS, contexto.getHandler()))
      return siguiente.handle();
    // tap corre solo si salió bien: un pedido rechazado no cambió nada
    return siguiente.handle().pipe(tap(() => void this.demo.anotarCambio()));
  }
}
