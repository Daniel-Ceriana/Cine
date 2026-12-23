import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Rol } from '@picture-house/compartido';
import { CLAVE_ROLES } from '../decoradores/roles.decorator.js';
import type { PedidoConUsuario } from '../usuario-sesion.js';

// Segundo guard global, corre después de SesionGuard y responde "¿te alcanza el rol?". Si no, 403.
// 401 = no sé quién sos (la web intenta renovar la sesión); 403 = sé quién sos y no podés (renovar no cambia nada).
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(contexto: ExecutionContext): boolean {
    const permitidos = this.reflector.getAllAndOverride<Rol[] | undefined>(CLAVE_ROLES, [
      contexto.getHandler(),
      contexto.getClass(),
    ]);
    if (!permitidos) return true;

    const { usuario } = contexto.switchToHttp().getRequest<PedidoConUsuario>();
    if (!usuario || !permitidos.includes(usuario.rol)) {
      throw new ForbiddenException({ mensaje: 'No tenés permiso para hacer esto' });
    }
    return true;
  }
}
