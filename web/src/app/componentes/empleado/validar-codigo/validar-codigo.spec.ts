import { Component, output, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { ActivatedRoute } from '@angular/router';
import type { EstadoDemo } from '@picture-house/compartido';
import { DemoService } from '../../../services/demo-service';
import { ValidacionService } from '../../../services/validacion-service';
import { LectorQr } from '../lector-qr/lector-qr';
import { ValidarCodigo } from './validar-codigo';

// jsdom no puede dibujar el QR
vi.mock('qrcode', () => ({ toDataURL: async (codigo: string) => `data:${codigo}` }));

const compra = {
  codigo: 'TEST-0001',
  comprador: 'Ana',
  pelicula: 'Dune',
  restriccion_edad: 0,
  inicio: '2027-01-10T23:00:00.000Z',
  sala_numero: 5,
  formato: '2D',
  idioma: 'castellano',
  butacas: [{ codigo: 'A1', tipo: 'normal' }],
  productos: [],
  combos: [],
};

// La cámara tiene su propia prueba (lector-qr.spec.ts): acá alcanza con uno de mentira que avisa lo mismo
@Component({ selector: 'app-lector-qr', template: '' })
class LectorDeMentira {
  leido = output<string>();
  fallo = output<string>();
}

describe('pantalla de validación', () => {
  const servicio = { consultar: vi.fn(), validar: vi.fn(), ejemplo: vi.fn() };
  const estado = signal<Partial<EstadoDemo> | null>(null);
  let pantalla: ComponentFixture<ValidarCodigo>;
  let html: HTMLElement;
  const ejemplo = () => html.querySelector('.ejemplo strong')?.textContent;
  const tocar = async (texto: string) => {
    [...html.querySelectorAll('button')].find((b) => b.textContent?.trim() === texto)!.click();
    await pantalla.whenStable();
  };

  beforeEach(async () => {
    vi.resetAllMocks();
    estado.set(null);
    servicio.consultar.mockResolvedValue({ puede_validar: true, motivo: null, compra });
    servicio.validar.mockResolvedValue({ puede_validar: true, motivo: null, compra });
    servicio.ejemplo.mockResolvedValueOnce('TEST-0001').mockResolvedValueOnce('TEST-0002');
    TestBed.configureTestingModule({
      providers: [
        { provide: ActivatedRoute, useValue: { snapshot: { data: { seccion: 'entrada' } } } },
        { provide: ValidacionService, useValue: servicio },
        { provide: DemoService, useValue: { estado, activa: () => estado()?.activa ?? false } },
      ],
    });
    TestBed.overrideComponent(ValidarCodigo, { remove: { imports: [LectorQr] }, add: { imports: [LectorDeMentira] } });
    pantalla = TestBed.createComponent(ValidarCodigo);
    html = pantalla.nativeElement;
    await pantalla.whenStable();
  });

  it('fuera de la demo no lo pide ni lo muestra', async () => {
    estado.set({ activa: false });
    await pantalla.whenStable();
    expect(servicio.ejemplo).not.toHaveBeenCalled();
    expect(ejemplo()).toBeUndefined();
  });

  it('en la demo lo muestra, el botón lo consulta y, al usarlo, trae otro', async () => {
    estado.set({ activa: true });
    await pantalla.whenStable();
    expect(ejemplo()).toBe('TEST-0001');

    await tocar('Usar este código');
    expect(servicio.consultar).toHaveBeenCalledWith('TEST-0001', 'entrada');
    await tocar('Confirmar ingreso');
    expect(servicio.validar).toHaveBeenCalledWith('TEST-0001', 'entrada');
    expect(ejemplo()).toBe('TEST-0002');
  });

  it('el QR del ejemplo es siempre de un código que todavía sirve', async () => {
    estado.set({ activa: true });
    await pantalla.whenStable();
    await tocar('Mostrar su QR'); // TEST-0001 pudo usarse desde el celular: pide otro
    await vi.waitFor(() => expect(html.querySelector('.ejemplo img')?.getAttribute('src')).toBe('data:TEST-0002'));
    expect(ejemplo()).toBe('TEST-0002');
    await tocar('Ocultar QR');
    expect(html.querySelector('.ejemplo img')).toBeNull();
  });

  describe('con la cámara', () => {
    const lector = (): LectorDeMentira | undefined =>
      pantalla.debugElement.query(By.directive(LectorDeMentira))?.componentInstance;

    it('al leer busca la compra y apaga la cámara, pero no valida hasta que se confirma', async () => {
      expect(lector()).toBeUndefined();
      await tocar('Escanear QR');
      lector()!.leido.emit('K7Q2-9XMD');
      await pantalla.whenStable();
      expect(servicio.consultar).toHaveBeenCalledWith('K7Q2-9XMD', 'entrada');
      expect(html.textContent).toContain('Dune');
      expect(lector()).toBeUndefined();
      expect(servicio.validar).not.toHaveBeenCalled();

      await tocar('Confirmar ingreso');
      expect(servicio.validar).toHaveBeenCalledWith('K7Q2-9XMD', 'entrada');
      await tocar('Escanear otro');
      expect(lector()).toBeDefined();
      expect(html.querySelector('.resultado')).toBeNull(); // no queda a la vista la compra anterior
    });

    it('si la cámara falla, lo dice y se puede seguir escribiendo el código', async () => {
      await tocar('Escanear QR');
      lector()!.fallo.emit('No hay permiso');
      await pantalla.whenStable();
      expect(html.querySelector('[role=alert]')?.textContent).toBe('No hay permiso');
      expect(lector()).toBeUndefined();
      expect(html.querySelector('#codigo')).not.toBeNull();
    });
  });

  it('después de un reinicio pide otro, y si no hay ninguno no muestra nada', async () => {
    estado.set({ activa: true, reiniciada_at: 'antes' });
    await pantalla.whenStable();
    estado.set({ activa: true, reiniciada_at: 'después' });
    await pantalla.whenStable();
    expect(ejemplo()).toBe('TEST-0002');
    servicio.ejemplo.mockResolvedValue(null);
    estado.set({ activa: true, reiniciada_at: 'otra vez' });
    await pantalla.whenStable();
    expect(ejemplo()).toBeUndefined();
  });
});
