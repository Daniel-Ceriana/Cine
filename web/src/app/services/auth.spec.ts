import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { demoraInterceptor, erroresInterceptor, sesionInterceptor } from '../interceptores/api.interceptores';
import { Auth } from './auth';
import { ServidorService } from './servidor-service';

const usuario = { id: 'u1', email: 'ana@example.com', nombre: 'Ana', apellido: 'Pérez', rol: 'cliente' };
const vencido = [{ mensaje: 'Tenés que iniciar sesión' }, { status: 401, statusText: 'Unauthorized' }] as const;

// Deja correr las promesas pendientes (el servicio usa async/await entre un pedido y el siguiente)
const esperar = () => new Promise((listo) => setTimeout(listo));

describe('sesión con la API', () => {
  let servidor: HttpTestingController; // hace de servidor: muestra los pedidos y se le dice qué contestar
  let http: HttpClient;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([demoraInterceptor, erroresInterceptor, sesionInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    servidor = TestBed.inject(HttpTestingController);
    http = TestBed.inject(HttpClient);
  });

  afterEach(() => servidor.verify()); // falla si quedó algún pedido que la prueba no esperaba

  async function conSesion(): Promise<Auth> {
    const auth = TestBed.inject(Auth);
    const entrada = auth.signIn('ana@example.com', 'clave');
    servidor.expectOne('/api/auth/login').flush({ token: 'viejo', usuario });
    await entrada;
    return auth;
  }

  it('un visitante no hace ningún pedido al abrir la app', async () => {
    const auth = TestBed.inject(Auth);
    await auth.esperarInicio();
    expect(auth.haySesion()).toBe(false);
  });

  it('si había sesión, la recupera con la cookie al abrir', async () => {
    localStorage.setItem('hay-sesion', '1');
    const auth = TestBed.inject(Auth);
    servidor.expectOne('/api/auth/renovar').flush({ token: 'nuevo', usuario });
    await auth.esperarInicio();
    expect(auth.rol()).toBe('cliente');
  });

  it('el token no se guarda en el navegador', async () => {
    await conSesion();
    expect(JSON.stringify({ ...localStorage })).not.toContain('viejo');
  });

  it('manda el token a la API y a nadie más', async () => {
    await conSesion();
    http.get('/api/usuarios/yo').subscribe();
    http.get('https://otro-sitio.com/datos').subscribe();
    const propio = servidor.expectOne('/api/usuarios/yo');
    const ajeno = servidor.expectOne('https://otro-sitio.com/datos');
    expect(propio.request.headers.get('Authorization')).toBe('Bearer viejo');
    expect(ajeno.request.headers.has('Authorization')).toBe(false);
  });

  it('con el token vencido renueva UNA vez y repite todos los pedidos', async () => {
    await conSesion();
    const a = firstValueFrom(http.get('/api/a'));
    const b = firstValueFrom(http.get('/api/b'));
    servidor.expectOne('/api/a').flush(...vencido);
    servidor.expectOne('/api/b').flush(...vencido);

    servidor.expectOne('/api/auth/renovar').flush({ token: 'nuevo', usuario }); // expectOne falla si hubiera dos
    await esperar();
    for (const ruta of ['/api/a', '/api/b']) {
      const repetido = servidor.expectOne(ruta);
      expect(repetido.request.headers.get('Authorization')).toBe('Bearer nuevo');
      repetido.flush('ok');
    }
    expect(await Promise.all([a, b])).toEqual(['ok', 'ok']);
  });

  it('si no se puede renovar, cierra la sesión y la pantalla recibe el error', async () => {
    const auth = await conSesion();
    const pedido = firstValueFrom(http.get('/api/a'));
    const falla = expect(pedido).rejects.toMatchObject({ message: 'Tenés que iniciar sesión', estado: 401 });
    servidor.expectOne('/api/a').flush(...vencido);
    servidor.expectOne('/api/auth/renovar').flush(...vencido);
    await falla;
    expect(auth.haySesion()).toBe(false);
    expect(localStorage.getItem('hay-sesion')).toBeNull();
  });

  it('un 403 no intenta renovar', async () => {
    await conSesion();
    const pedido = firstValueFrom(http.get('/api/a'));
    const falla = expect(pedido).rejects.toMatchObject({ estado: 403 });
    servidor.expectOne('/api/a').flush({ mensaje: 'No tenés permiso' }, { status: 403, statusText: 'Forbidden' });
    await falla;
  });

  it('sin internet al abrir no olvida la sesión: puede seguir viva', async () => {
    localStorage.setItem('hay-sesion', '1');
    const auth = TestBed.inject(Auth);
    servidor.expectOne('/api/auth/renovar').error(new ProgressEvent('error'));
    await auth.esperarInicio();
    expect(auth.haySesion()).toBe(false);
    expect(localStorage.getItem('hay-sesion')).toBe('1');
  });

  it('avisa que el servidor está despertando si tarda más de 3 segundos, y deja de avisar', () => {
    vi.useFakeTimers();
    try {
      const { despertando } = TestBed.inject(ServidorService);
      http.get('/api/a').subscribe();
      vi.advanceTimersByTime(2900);
      expect(despertando()).toBe(false);
      vi.advanceTimersByTime(200);
      expect(despertando()).toBe(true);
      servidor.expectOne('/api/a').flush('ok');
      expect(despertando()).toBe(false);
    } finally {
      vi.useRealTimers();
    }
  });
});
