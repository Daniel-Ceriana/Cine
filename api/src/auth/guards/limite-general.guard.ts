import { CanActivate, ExecutionContext, Inject, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ThrottlerException, ThrottlerStorage } from '@nestjs/throttler';
import type { Request } from 'express';
import type { VariablesEntorno } from '../../configuracion/variables-entorno.js';
import { ipDelPedido } from '../ip-del-pedido.js';

export const PEDIDOS_POR_MINUTO = 300;
const MINUTO = 60_000;

// Tope de pedidos por persona sumando TODA la API. ThrottlerGuard no sirve para esto porque lleva una cuenta por cada ruta; igual
// sigue en las rutas que necesitan un límite más bajo (login, reservas). Los dos usan el mismo contador en memoria (ThrottlerStorage).
// Una persona usa unos 20 o 30 por minuto: esto frena a un programa. Es el primer guard, así lo frenado no llega ni a la base.
@Injectable()
export class LimiteGeneralGuard implements CanActivate {
  constructor(
    @Inject(ThrottlerStorage) private readonly contador: ThrottlerStorage,
    private readonly config: ConfigService<VariablesEntorno, true>,
  ) {}

  async canActivate(contexto: ExecutionContext): Promise<boolean> {
    const pedido = contexto.switchToHttp().getRequest<Request>();
    const ip = ipDelPedido(pedido, this.config.get('ENTORNO', { infer: true }));
    const { isBlocked } = await this.contador.increment(`general-${ip}`, MINUTO, PEDIDOS_POR_MINUTO, MINUTO, 'general');
    if (isBlocked) throw new ThrottlerException(); // 429: el mensaje lo pone ErroresFilter
    return true;
  }
}
