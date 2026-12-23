import { ipDelPedido } from './ip-del-pedido.js';

describe('ipDelPedido', () => {
  const pedido = { ip: '127.0.0.1', headers: { 'cf-connecting-ip': '200.1.2.3', 'x-forwarded-for': '6.6.6.6' } };

  it('en producción usa la IP que informa Cloudflare', () => {
    expect(ipDelPedido(pedido, 'produccion')).toBe('200.1.2.3');
  });

  it('en local ignora el encabezado, que cualquiera podría inventar', () => {
    expect(ipDelPedido(pedido, 'local')).toBe('127.0.0.1');
  });

  it('sin el encabezado usa la IP de la conexión', () => {
    expect(ipDelPedido({ ip: '10.0.0.1', headers: {} }, 'produccion')).toBe('10.0.0.1');
  });
});
