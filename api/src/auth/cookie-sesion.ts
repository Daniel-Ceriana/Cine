import type { CookieOptions, Request, Response } from 'express';
import { DURACION_SESION_MS } from './sesiones.service.js';

const NOMBRE = 'sesion';

function opciones(segura: boolean): CookieOptions {
  return {
    httpOnly: true, // JavaScript no la puede leer: un script inyectado en la página no se la lleva
    secure: segura, // solo por HTTPS (en local no hay)
    sameSite: 'strict', // otro sitio no puede hacer que el navegador la mande (ataque CSRF)
    path: '/api/auth', // viaja solo a estas rutas, que son las únicas que la usan
  };
}

export function guardarCookie(respuesta: Response, tokenLargo: string, segura: boolean): void {
  respuesta.cookie(NOMBRE, tokenLargo, { ...opciones(segura), maxAge: DURACION_SESION_MS });
}

export function borrarCookie(respuesta: Response, segura: boolean): void {
  respuesta.clearCookie(NOMBRE, opciones(segura)); // tiene que llevar las mismas opciones o el navegador no la borra
}

// Express sabe escribir cookies pero no leerlas. Llegan todas en un encabezado: "a=1; sesion=abc". Es la única que usamos,
// así que alcanza con esto en vez de sumar una librería.
export function leerCookie(pedido: Request): string | undefined {
  const prefijo = `${NOMBRE}=`;
  return pedido.headers.cookie
    ?.split(';')
    .map((parte) => parte.trim())
    .find((parte) => parte.startsWith(prefijo))
    ?.slice(prefijo.length);
}
