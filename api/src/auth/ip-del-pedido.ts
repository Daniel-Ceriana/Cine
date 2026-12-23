import type { VariablesEntorno } from '../configuracion/variables-entorno.js';

// Por quién se cuenta el límite de intentos. En Render los pedidos pasan por intermediarios, así que `ip` es la de ellos: sin
// esto, todos los visitantes compartirían un mismo contador. Cloudflare (adelante de Render) pone la IP real en
// cf-connecting-ip y pisa la que mande el visitante. X-Forwarded-For no sirve: en Render se puede falsificar.
// En local no hay Cloudflare y cualquiera podría inventar el encabezado, por eso ahí se ignora.
// OJO P5h: con Vercel adelante, esa IP va a ser la de Vercel. Hay que revisarlo al publicar la web.
export function ipDelPedido(pedido: Record<string, any>, entorno: VariablesEntorno['ENTORNO']): string {
  const ipReal: unknown = entorno === 'produccion' ? pedido.headers['cf-connecting-ip'] : undefined;
  return typeof ipReal === 'string' && ipReal ? ipReal : String(pedido.ip);
}
