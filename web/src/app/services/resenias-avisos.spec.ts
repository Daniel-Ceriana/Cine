import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { AlertaService } from './alerta-service';
import { Auth } from './auth';
import { NotificacionService } from './notificacion-service';
import { ReseniaService } from './resenia-service';
import { ValidacionService } from './validacion-service';

describe('servicios de validación, reseñas y avisos contra la API', () => {
  let servidor: HttpTestingController;
  let perfil: { id: string } | null;

  beforeEach(() => {
    perfil = { id: 'u1' };
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: Auth, useValue: { perfil: () => perfil } },
      ],
    });
    servidor = TestBed.inject(HttpTestingController);
  });
  afterEach(() => servidor.verify());

  it('cada sector consulta y valida en su propia ruta, aunque el código venga con símbolos', () => {
    const validacion = TestBed.inject(ValidacionService);
    validacion.consultar(' k7q2/9xmd ', 'entrada');
    servidor.expectOne({ method: 'GET', url: '/api/validacion/entrada/k7q2%2F9xmd' }).flush({});
    validacion.validar('K7Q2-9XMD', 'candy');
    servidor.expectOne({ method: 'POST', url: '/api/validacion/candy/K7Q2-9XMD' }).flush({});
  });

  it('las puntuaciones quedan por película', async () => {
    const puntuaciones = TestBed.inject(ReseniaService).getPuntuaciones();
    servidor.expectOne('/api/puntuaciones').flush([{ pelicula_id: 'p1', promedio: 4.5, cantidad: 2 }]);
    expect((await puntuaciones).get('p1')?.promedio).toBe(4.5);
  });

  it('las notificaciones se piden sin mandar de quién son', () => {
    TestBed.inject(NotificacionService).getMias();
    servidor.expectOne('/api/usuarios/yo/notificaciones').flush([]);
  });

  it('"Avisarme" pide el aviso y, si ya estaba, lo quita', async () => {
    const alertas = TestBed.inject(AlertaService);
    const activar = alertas.alternar('p1');
    servidor.expectOne({ method: 'PUT', url: '/api/usuarios/yo/alertas/p1' }).flush(null);
    await activar;
    expect(alertas.activas().has('p1')).toBe(true);

    const quitar = alertas.alternar('p1');
    servidor.expectOne({ method: 'DELETE', url: '/api/usuarios/yo/alertas/p1' }).flush(null);
    await quitar;
    expect(alertas.activas().has('p1')).toBe(false);
  });

  it('sin sesión no se pide nada de alertas', async () => {
    perfil = null;
    const alertas = TestBed.inject(AlertaService);
    await alertas.cargar();
    await alertas.revisar();
    expect(alertas.activas().size).toBe(0);
  });
});
