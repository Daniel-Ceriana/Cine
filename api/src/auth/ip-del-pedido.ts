import type { ConfigService } from '@nestjs/config';
import type { VariablesEntorno } from '../configuracion/variables-entorno.js';

type Entorno = Pick<VariablesEntorno, 'ENTORNO' | 'CLAVE_PROXY'>;

// Por quién se cuenta el límite de intentos. En producción los pedidos pasan por intermediarios, así que `ip` es la de ellos: sin
// esto, todos los visitantes compartirían un mismo contador. Hay dos caminos:
//   web:     navegador -> Vercel -> Cloudflare -> Render
//   directo: navegador -> Cloudflare -> Render (Swagger y el mapa en vivo)
export function ipDelPedido(pedido: Record<string, any>, { ENTORNO, CLAVE_PROXY }: Entorno): string {
  // En local no hay intermediarios, y cualquiera podría inventar estos encabezados
  if (ENTORNO !== 'produccion') return String(pedido.ip);

  // Vercel agrega la clave a cada pedido (web/vercel.json). Solo si coincide se le cree el x-forwarded-for, donde pone primero la IP
  // de quien visita la web. Sin este control alcanzaría con entrar directo a Render e inventar una IP por pedido.
  if (CLAVE_PROXY && pedido.headers['x-clave-proxy'] === CLAVE_PROXY) {
    const visitante = primera(pedido.headers['x-forwarded-for']);
    if (visitante) return visitante;
  }

  // Cloudflare pone acá la IP de quien se conectó y pisa la que mande el visitante
  return primera(pedido.headers['cf-connecting-ip']) || String(pedido.ip);
}

export const entornoProxy = (config: ConfigService<VariablesEntorno, true>): Entorno => ({
  ENTORNO: config.get('ENTORNO', { infer: true }),
  CLAVE_PROXY: config.get('CLAVE_PROXY', { infer: true }),
});

// 'visitante, intermediario 1, intermediario 2' -> 'visitante'
const primera = (encabezado: unknown): string => (typeof encabezado === 'string' ? encabezado.split(',')[0].trim() : '');
