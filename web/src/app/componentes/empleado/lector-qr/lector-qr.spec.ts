import { ComponentFixture, TestBed } from '@angular/core/testing';
import { CREAR_LECTOR } from '../../../utilidades/leer-qr';
import { LectorQr } from './lector-qr';

// jsdom no tiene cámara ni dibuja imágenes: se simulan las dos. Lo que decide si un texto es un código es el de verdad.
const leer = vi.fn<() => string | null>();

describe('lector de QR', () => {
  const pista = { stop: vi.fn() };
  const camara = { getTracks: () => [pista] } as unknown as MediaStream;
  const getUserMedia = vi.fn();
  const leido = vi.fn();
  const fallo = vi.fn();
  let pantalla: ComponentFixture<LectorQr>;

  const abrir = async () => {
    pantalla = TestBed.createComponent(LectorQr);
    pantalla.componentInstance.leido.subscribe(leido);
    pantalla.componentInstance.fallo.subscribe(fallo);
    await pantalla.whenStable();
  };
  const conCamara = (valor: unknown) =>
    Object.defineProperty(navigator, 'mediaDevices', { value: valor, configurable: true });

  beforeEach(() => {
    vi.resetAllMocks();
    vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue();
    conCamara({ getUserMedia });
    getUserMedia.mockResolvedValue(camara);
    TestBed.configureTestingModule({ providers: [{ provide: CREAR_LECTOR, useValue: async () => leer }] });
    leer.mockReturnValue(null);
  });
  afterEach(() => {
    vi.restoreAllMocks();
    Reflect.deleteProperty(navigator, 'mediaDevices');
  });

  it('sigue buscando hasta encontrar un código, lo avisa una vez y apaga la cámara', async () => {
    leer.mockReturnValueOnce(null).mockReturnValueOnce('https://otra-cosa.com').mockReturnValue('K7Q2-9XMD');
    await abrir();
    await vi.waitFor(() => expect(leido).toHaveBeenCalled());
    expect(leido.mock.calls).toEqual([['K7Q2-9XMD']]);
    expect(leer).toHaveBeenCalledTimes(3);
    expect(pista.stop).toHaveBeenCalled();
  });

  it('un QR de otra cosa no se da por leído: se avisa', async () => {
    leer.mockReturnValue('https://otra-cosa.com');
    await abrir();
    await vi.waitFor(async () => {
      await pantalla.whenStable();
      expect(pantalla.nativeElement.textContent).toContain('Ese QR no es de una entrada');
    });
    expect(leido).not.toHaveBeenCalled();
    expect(pista.stop).not.toHaveBeenCalled();
  });

  it('al salir de la pantalla se apaga', async () => {
    await abrir();
    await vi.waitFor(() => expect(leer).toHaveBeenCalled());
    pantalla.destroy();
    expect(pista.stop).toHaveBeenCalled();
  });

  it('si se cierra antes de contestar el permiso, la cámara no queda prendida', async () => {
    let permitir!: (camara: MediaStream) => void;
    getUserMedia.mockReturnValue(new Promise((ok) => (permitir = ok)));
    await abrir();
    pantalla.destroy();
    permitir(camara);
    await vi.waitFor(() => expect(pista.stop).toHaveBeenCalled());
    expect(leer).not.toHaveBeenCalled();
    expect(fallo).not.toHaveBeenCalled();
  });

  it.each([
    ['NotAllowedError', 'No hay permiso'],
    ['NotFoundError', 'No se encontró ninguna cámara'],
    ['NotReadableError', 'en uso en otra aplicación'],
    ['OtroError', 'No se pudo abrir la cámara'],
  ])('%s: explica qué pasó', async (nombre, mensaje) => {
    getUserMedia.mockRejectedValue(new DOMException('', nombre));
    await abrir();
    await vi.waitFor(() => expect(fallo).toHaveBeenCalledWith(expect.stringContaining(mensaje)));
  });

  it('sin https el navegador no ofrece la cámara: también se explica', async () => {
    conCamara(undefined);
    await abrir();
    await vi.waitFor(() => expect(fallo).toHaveBeenCalledWith(expect.stringContaining('https')));
  });
});
