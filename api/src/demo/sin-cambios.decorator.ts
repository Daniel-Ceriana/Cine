import { SetMetadata } from '@nestjs/common';

export const CLAVE_SIN_CAMBIOS = 'sinCambios';

// @SinCambios(): esta ruta no es un GET, pero tampoco deja nada distinto en la demo (entrar, calcular un precio). Sin esta
// etiqueta, cualquier POST, PUT, PATCH o DELETE que sale bien pone en marcha las 4 horas del reinicio. Olvidarla solo hace que
// la demo se reinicie de más.
export const SinCambios = () => SetMetadata(CLAVE_SIN_CAMBIOS, true);
