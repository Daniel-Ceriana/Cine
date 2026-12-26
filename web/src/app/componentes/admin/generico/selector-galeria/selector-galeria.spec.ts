import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Auth } from '../../../../services/auth';
import { ImagenService } from '../../../../services/imagen-service';
import { SelectorGaleria } from './selector-galeria';

const poster = { id: 'i1', url: 'https://fotos.test/1.jpg', nombre: 'Pochoclo', carpeta: 'peliculas' };
const nuevo = { id: 'i2', url: 'https://fotos.test/2.jpg', nombre: 'Nuevo', carpeta: 'peliculas' };

describe('galería de imágenes', () => {
  const servicio = { getGaleria: vi.fn(), subir: vi.fn() };
  let pantalla: ComponentFixture<SelectorGaleria>;
  let html: HTMLElement;

  async function abrir(tipo: string) {
    TestBed.configureTestingModule({
      providers: [
        { provide: ImagenService, useValue: servicio },
        { provide: Auth, useValue: { perfil: signal({ tipo }) } },
      ],
    });
    pantalla = TestBed.createComponent(SelectorGaleria);
    pantalla.componentRef.setInput('carpeta', 'peliculas');
    html = pantalla.nativeElement;
    await pantalla.whenStable();
    html.querySelector('button')!.click();
    await pantalla.whenStable();
  }

  async function subir(archivo: File) {
    const entrada = html.querySelector<HTMLInputElement>('input[type=file]')!;
    Object.defineProperty(entrada, 'files', { value: [archivo] });
    entrada.dispatchEvent(new Event('change'));
    await pantalla.whenStable();
  }

  beforeEach(() => {
    vi.resetAllMocks();
    servicio.getGaleria.mockResolvedValue([poster]);
  });

  it('elegir una imagen la devuelve y cierra la galería', async () => {
    await abrir('demo');
    html.querySelector<HTMLButtonElement>('.galeria__opcion')!.click();
    await pantalla.whenStable();
    expect(pantalla.componentInstance.url()).toBe(poster.url);
    expect(html.querySelector('.galeria__opcion')).toBeNull();
  });

  it('un admin de la demo puede elegir pero no subir', async () => {
    await abrir('demo');
    expect(html.querySelector('input[type=file]')).toBeNull();
    expect(html.textContent).toContain('solo el propietario');
  });

  it('el propietario sube una imagen y queda elegida', async () => {
    servicio.subir.mockResolvedValue(nuevo);
    await abrir('propietario');
    await subir(new File(['x'], 'nuevo.png', { type: 'image/png' }));
    expect(servicio.subir).toHaveBeenCalledTimes(1);
    expect(pantalla.componentInstance.url()).toBe(nuevo.url);
  });

  it.each([
    ['no es una imagen permitida', new File(['x'], 'nota.pdf', { type: 'application/pdf' }), 'JPG, PNG o WebP'],
    ['pesa más de 2 MB', new File([new Uint8Array(2 * 1024 * 1024 + 1)], 'x.png', { type: 'image/png' }), 'más de 2 MB'],
  ])('si el archivo %s, avisa sin mandarlo', async (_, archivo, mensaje) => {
    await abrir('propietario');
    await subir(archivo);
    expect(html.querySelector('[role=alert]')?.textContent).toContain(mensaje);
    expect(servicio.subir).not.toHaveBeenCalled();
  });

  it('si no se puede cargar, muestra el error y deja reintentar', async () => {
    servicio.getGaleria.mockRejectedValueOnce(new Error('Sin conexión'));
    await abrir('demo');
    expect(html.querySelector('[role=alert]')?.textContent).toContain('Sin conexión');
    [...html.querySelectorAll('button')].find((b) => b.textContent === 'Reintentar')!.click();
    await pantalla.whenStable();
    expect(html.querySelectorAll('.galeria__opcion')).toHaveLength(1);
  });
});
