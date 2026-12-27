import { ComponentFixture, TestBed } from '@angular/core/testing';
import { BUTACAS } from '../../../modelos/sala-plantilla';
import { MapaButacas } from './mapa-butacas';

describe('mapa de butacas', () => {
  let pantalla: ComponentFixture<MapaButacas>;
  const butaca = (codigo: string): HTMLButtonElement => pantalla.nativeElement.querySelector(`[data-codigo="${codigo}"]`);
  const enFoco = () => (document.activeElement as HTMLElement).dataset['codigo'];
  const tecla = (key: string) => {
    const evento = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });
    document.activeElement!.dispatchEvent(evento);
    return evento;
  };
  const deFila = (fila: string) => BUTACAS.filter((b) => b.fila === fila);

  beforeEach(async () => {
    pantalla = TestBed.createComponent(MapaButacas);
    document.body.append(pantalla.nativeElement); // el foco solo funciona si está en la página
    pantalla.componentRef.setInput('ocupacion', [
      { codigo: 'A3', estado: 'vendida' },
      { codigo: 'A4', estado: 'reservada' },
      { codigo: 'A6', estado: 'reservada' },
    ]);
    pantalla.componentRef.setInput('seleccionadas', ['A6']);
    await pantalla.whenStable();
  });

  it('muestra cada estado, y la que elegí es mía aunque figure reservada', () => {
    expect(butaca('A3').classList).toContain('butaca--vendida');
    expect(butaca('A4').classList).toContain('butaca--reservada');
    expect(butaca('A6').classList).toContain('butaca--seleccionada');
    expect(butaca('A6').classList).not.toContain('butaca--reservada');
    expect(butaca('B3').classList).toContain('butaca--libre');
  });

  it('el estado no depende solo del color: también está en el texto', () => {
    expect(butaca('A3').getAttribute('aria-label')).toMatch(/^A3 · .*ocupada$/);
    expect(butaca('A6').getAttribute('aria-pressed')).toBe('true');
    expect(butaca('B3').getAttribute('aria-pressed')).toBe('false');
    const vip = BUTACAS.find((b) => b.tipo === 'vip')!;
    expect(butaca(vip.codigo).getAttribute('aria-label')).toContain('VIP');
  });

  it('avisa cuál se tocó', () => {
    const tocada = vi.fn();
    pantalla.componentInstance.butacaClick.subscribe(tocada);
    butaca('B3').click();
    expect(tocada.mock.calls).toEqual([['B3']]);
  });

  it('con el teclado hay una sola parada de Tab, que es la última en la que se estuvo', async () => {
    const paradas = () => [...pantalla.nativeElement.querySelectorAll('.butaca[tabindex="0"]')].map((b) => b.dataset.codigo);
    expect(paradas()).toEqual([BUTACAS[0].codigo]);
    butaca('B3').focus();
    await pantalla.whenStable();
    expect(paradas()).toEqual(['B3']);
  });

  it('las flechas recorren la fila sin salirse, e Inicio y Fin van a las puntas', () => {
    const [primera, segunda] = deFila('A');
    const ultima = deFila('A').at(-1)!;
    butaca(primera.codigo).focus();
    tecla('ArrowLeft'); // no hay nada a la izquierda
    expect(enFoco()).toBe(primera.codigo);
    tecla('ArrowRight');
    expect(enFoco()).toBe(segunda.codigo);
    tecla('End');
    expect(enFoco()).toBe(ultima.codigo);
    tecla('Home');
    expect(enFoco()).toBe(primera.codigo);
  });

  it('arriba y abajo van a la butaca más cercana, y saltean el espacio entre la J y la L', () => {
    const desde = deFila('J')[3];
    butaca(desde.codigo).focus();
    tecla('ArrowDown');
    expect(enFoco()).toMatch(/^L/);
    const llegada = deFila('L').find((b) => b.codigo === enFoco())!;
    const distancias = deFila('L').map((b) => Math.abs(b.numero - desde.numero));
    expect(Math.abs(llegada.numero - desde.numero)).toBe(Math.min(...distancias));
    tecla('ArrowUp');
    expect(enFoco()).toMatch(/^J/);
  });

  it('las flechas no mueven la página, pero el resto de las teclas sigue su camino', () => {
    butaca('B3').focus();
    expect(tecla('ArrowDown').defaultPrevented).toBe(true);
    expect(tecla('Tab').defaultPrevented).toBe(false);
    expect(tecla('Enter').defaultPrevented).toBe(false);
  });
});
