import { createParamDecorator, ExecutionContext, SetMetadata } from '@nestjs/common';
import type { PedidoConUsuario, UsuarioSesion } from '../usuario-sesion.js';

export const CLAVE_SESION_OPCIONAL = 'sesionOpcional';

// @SesionOpcional(): se puede usar sin sesión, pero si el pedido trae un token se lo mira. Es distinto de @Publico(), que ni lee
// el token. Lo usa la compra: se puede comprar sin cuenta, y con cuenta hay cupón, puntos y crédito.
export const SesionOpcional = () => SetMetadata(CLAVE_SESION_OPCIONAL, true);

// La cuenta que hace el pedido, o null si es un visitante
export const UsuarioOpcional = createParamDecorator(
  (_dato: unknown, contexto: ExecutionContext): UsuarioSesion | null =>
    contexto.switchToHttp().getRequest<PedidoConUsuario>().usuario ?? null,
);
