import { BUTACAS } from './sala-plantilla';

// El mapa que dibuja la app tiene que coincidir con la tabla butacas de la base: si no, se ofrecen butacas que no existen
describe('plano de la sala', () => {
  const tipos = (tipo: string) => BUTACAS.filter((b) => b.tipo === tipo);

  it('tiene 518 butacas: 420 comunes, 84 VIP y 14 accesibles', () => {
    expect(BUTACAS).toHaveLength(518);
    expect([tipos('normal').length, tipos('vip').length, tipos('accesible').length]).toEqual([420, 84, 14]);
  });

  it('no repite códigos', () => {
    expect(new Set(BUTACAS.map((b) => b.codigo)).size).toBe(BUTACAS.length);
  });

  it('no hay fila K ni butacas en los pasillos (5 y 26)', () => {
    expect(BUTACAS.some((b) => b.fila === 'K' || b.numero === 5 || b.numero === 26)).toBe(false);
  });
});
