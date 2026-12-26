import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { demoInterceptor } from '../interceptores/api.interceptores';
import { DemoService } from './demo-service';

describe('DemoService', () => {
  let demo: DemoService;
  let http: HttpClient;
  let servidor: HttpTestingController;

  const estado = (reiniciada_at: string) => ({ activa: true, acceso_rapido: true, reiniciada_at, proximo_reinicio: reiniciada_at });
  const espera = () => new Promise((listo) => setTimeout(listo));

  beforeEach(async () => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(withInterceptors([demoInterceptor])), provideHttpClientTesting()],
    });
    demo = TestBed.inject(DemoService);
    http = TestBed.inject(HttpClient);
    servidor = TestBed.inject(HttpTestingController);
    demo.cargar();
    servidor.expectOne('/api/demo').flush(estado('A'), { headers: { 'X-Demo': 'A-1' } });
    await espera();
  });
  afterEach(() => servidor.verify()); // que no haya pedidos de más

  it('mientras la huella no cambia, no vuelve a preguntar', () => {
    http.get('/api/peliculas').subscribe();
    servidor.expectOne('/api/peliculas').flush([], { headers: { 'X-Demo': 'A-1' } });
    expect(demo.activa()).toBe(true);
    expect(demo.seReinicio()).toBe(false);
  });

  it('si alguien cambió algo, actualiza la hora sin avisar de un reinicio', async () => {
    http.get('/api/peliculas').subscribe();
    servidor.expectOne('/api/peliculas').flush([], { headers: { 'X-Demo': 'A-2' } });
    servidor.expectOne('/api/demo').flush({ ...estado('A'), proximo_reinicio: 'antes' }, { headers: { 'X-Demo': 'A-2' } });
    await espera();
    expect(demo.estado()?.proximo_reinicio).toBe('antes');
    expect(demo.seReinicio()).toBe(false);
  });

  it('se entera de un reinicio también por un error', async () => {
    http.get('/api/reservas/1').subscribe({ error: () => undefined });
    servidor.expectOne('/api/reservas/1').flush({}, { status: 404, statusText: 'No', headers: { 'X-Demo': 'B-1' } });
    servidor.expectOne('/api/demo').flush(estado('B'), { headers: { 'X-Demo': 'B-1' } });
    await espera();
    expect(demo.seReinicio()).toBe(true);
  });
});
