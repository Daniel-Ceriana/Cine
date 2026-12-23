import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import type { PedidoConUsuario, UsuarioSesion } from '../usuario-sesion.js';

// @UsuarioActual() usuario: UsuarioSesion -> le da al controlador la cuenta que dejó SesionGuard en el pedido.
// El controlador se la pasa al servicio como un parámetro más: se ve de dónde sale y es fácil de probar.
export const UsuarioActual = createParamDecorator((_dato: unknown, contexto: ExecutionContext): UsuarioSesion => {
  const { usuario } = contexto.switchToHttp().getRequest<PedidoConUsuario>();
  // Solo pasa si se usa en una ruta @Publico(): es un error de programación, no del visitante
  if (!usuario) throw new Error('@UsuarioActual() en una ruta sin sesión');
  return usuario;
});
