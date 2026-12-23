import type { TipoCuenta } from '@picture-house/compartido';
import type { Request } from 'express';
import type { Actor } from '../log/log.service.js';

// Quién está haciendo el pedido. Lo arma SesionGuard y lo recibe el controlador con @UsuarioActual().
// Extiende Actor (id, nombre y rol): se le puede pasar directo a LogService.registrar.
export interface UsuarioSesion extends Actor {
  tipo: TipoCuenta;
  sesionId: string;
}

// El pedido de Express con el usuario que le agrega el guard
export interface PedidoConUsuario extends Request {
  usuario?: UsuarioSesion;
}
