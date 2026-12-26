import { ipDelPedido } from './ip-del-pedido.js';

const CLAVE = 'una-clave-larga-que-solo-saben-vercel-y-la-api';
const PRODUCCION = { ENTORNO: 'produccion', CLAVE_PROXY: CLAVE } as const;

describe('ipDelPedido', () => {
  const directo = { ip: '10.0.0.1', headers: { 'cf-connecting-ip': '200.1.2.3', 'x-forwarded-for': '6.6.6.6' } };
  const porVercel = {
    ip: '10.0.0.1',
    headers: { 'cf-connecting-ip': '76.76.21.21', 'x-forwarded-for': '190.4.5.6, 76.76.21.21, 10.0.0.2', 'x-clave-proxy': CLAVE },
  };

  it('por Vercel usa la IP de quien visita la web, no la de Vercel', () => {
    expect(ipDelPedido(porVercel, PRODUCCION)).toBe('190.4.5.6');
  });

  it('directo a Render usa la que informa Cloudflare e ignora la inventada', () => {
    expect(ipDelPedido(directo, PRODUCCION)).toBe('200.1.2.3');
  });

  it.each([
    ['la clave no coincide', 'otra', PRODUCCION],
    ['no hay clave configurada', '', { ENTORNO: 'produccion' } as const],
    // si en Vercel falta la variable, manda el nombre tal cual
    ['Vercel no tiene la variable', '$CLAVE_PROXY', PRODUCCION],
  ])('si %s, no le cree al x-forwarded-for', (_caso, clave, entorno) => {
    const pedido = { ...porVercel, headers: { ...porVercel.headers, 'x-clave-proxy': clave } };
    expect(ipDelPedido(pedido, entorno)).toBe('76.76.21.21');
  });

  it('en local ignora los encabezados, que cualquiera podría inventar', () => {
    expect(ipDelPedido(porVercel, { ...PRODUCCION, ENTORNO: 'local' })).toBe('10.0.0.1');
  });

  it('sin encabezados usa la IP de la conexión', () => {
    expect(ipDelPedido({ ip: '10.0.0.1', headers: {} }, PRODUCCION)).toBe('10.0.0.1');
  });
});
