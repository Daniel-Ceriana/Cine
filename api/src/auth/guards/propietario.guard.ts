import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import type { PedidoConUsuario } from '../usuario-sesion.js';

// Para lo que en la demo no puede hacer cualquier admin. Se pone en la ruta con @UseGuards(PropietarioGuard) y corre después
// de los dos guards globales, así que el usuario ya está identificado.
@Injectable()
export class PropietarioGuard implements CanActivate {
  canActivate(contexto: ExecutionContext): boolean {
    const { usuario } = contexto.switchToHttp().getRequest<PedidoConUsuario>();
    if (usuario?.tipo !== 'propietario') {
      throw new ForbiddenException({ mensaje: 'En la demo, subir imágenes está reservado al propietario. Elegí una de la galería.' });
    }
    return true;
  }
}
