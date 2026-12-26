import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute } from '@angular/router';
import type { EstadoDemo } from '@picture-house/compartido';
import { DemoService } from '../../../services/demo-service';
import { ValidacionService } from '../../../services/validacion-service';
import { ValidarCodigo } from './validar-codigo';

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

describe('código de ejemplo en la validación', () => {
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
