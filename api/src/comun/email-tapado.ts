import type { UsuarioSesion } from '../auth/usuario-sesion.js';

// 'ana@gmail.com' -> 'an***@gmail.com'. Siempre tres asteriscos: no se sabe ni el largo
export function taparEmail(email: string): string {
  const arroba = email.lastIndexOf('@');
  return `${email.slice(0, Math.min(2, arroba - 1))}***${email.slice(arroba)}`;
}

// En la demo cualquiera entra como admin, así que los emails de otros se le muestran tapados. El propietario los ve enteros. Se tapan
// acá y no en la web: lo que sale de la API se puede leer aunque la pantalla no lo muestre.
export const emailPara = (actor: Pick<UsuarioSesion, 'tipo'>, email: string): string =>
  actor.tipo === 'propietario' ? email : taparEmail(email);
