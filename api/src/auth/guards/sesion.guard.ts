import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { CLAVE_PUBLICO } from '../decoradores/publico.decorator.js';
import { CLAVE_SESION_OPCIONAL } from '../decoradores/sesion-opcional.decorator.js';
import { SesionesService } from '../sesiones.service.js';
import type { PedidoConUsuario } from '../usuario-sesion.js';

// Un guard corre antes del controlador y contesta una sola pregunta: ¿este pedido pasa?
// Este es global (APP_GUARD en auth.module.ts) y responde "¿quién sos?". Si no hay una sesión válida, 401.
@Injectable()
export class SesionGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector, // lee las etiquetas que ponen los decoradores
    private readonly sesiones: SesionesService,
  ) {}

  async canActivate(contexto: ExecutionContext): Promise<boolean> {
    // Primero mira la ruta y, si no tiene la etiqueta, el controlador
    const lugares = [contexto.getHandler(), contexto.getClass()];
    if (this.reflector.getAllAndOverride<boolean>(CLAVE_PUBLICO, lugares)) return true;

    const pedido = contexto.switchToHttp().getRequest<PedidoConUsuario>();
    // Sin token pasa como visitante. Con uno vencido NO: seguiría como visitante sin enterarse y perdería sus beneficios. El 401 hace
    // que la web renueve la sesión y repita el pedido.
    const opcional = this.reflector.getAllAndOverride<boolean>(CLAVE_SESION_OPCIONAL, lugares);
    if (opcional && !pedido.headers.authorization) return true;

    const [tipo, token] = pedido.headers.authorization?.split(' ') ?? [];
    const usuario = tipo === 'Bearer' && token ? await this.sesiones.usuarioDelToken(token) : null;
    if (!usuario) throw new UnauthorizedException({ mensaje: 'Tenés que iniciar sesión' });

    pedido.usuario = usuario; // desde acá lo leen RolesGuard y @UsuarioActual()
    return true;
  }
}
