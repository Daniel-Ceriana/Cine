import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { FuncionConRelaciones } from '../modelos/funcion-model';
import { ConfiguracionService } from './configuracion-service';
import { FuncionService } from './funcion-service';
import { ImagenService } from './imagen-service';
import { PeliculaService } from './peliculas-service';

const DIA = 86_400_000;
const enDias = (dias: number) => new Date(Date.now() + dias * DIA).toISOString();

function funcion(datos: Partial<FuncionConRelaciones>): FuncionConRelaciones {
  return {
    id: 'f', pelicula_id: 'p1', serie_id: 's1', inicio: enDias(2), idioma: 'castellano', precio_base: 1000,
    con_preventa: false, activa: true,
    peliculas: { fecha_estreno: '2020-01-01', precio_preventa: 0, dias_preventa: 0 },
    salas: { formato: '2D' },
    ...datos,
  } as FuncionConRelaciones;
}

describe('servicios del catálogo contra la API', () => {
  let servidor: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    servidor = TestBed.inject(HttpTestingController);
  });
  afterEach(() => servidor.verify());

  it('la cartelera usa la ruta pública y el admin la suya', () => {
    const peliculas = TestBed.inject(PeliculaService);
    peliculas.getAll(true);
    peliculas.getAll();
    servidor.expectOne('/api/peliculas').flush([]);
    servidor.expectOne('/api/admin/peliculas').flush([]);
  });

  it('junta los idiomas y formatos de cada película sin repetir', async () => {
    const oferta = TestBed.inject(FuncionService).getOfertaPorPelicula();
    servidor.expectOne('/api/funciones').flush([
      funcion({}),
      funcion({ idioma: 'subtitulada' }),
      funcion({}),
      funcion({ pelicula_id: 'p2' }),
    ]);
    expect(Object.fromEntries(await oferta)).toEqual({
      p1: { idiomas: ['castellano', 'subtitulada'], formatos: ['2D'] },
      p2: { idiomas: ['castellano'], formatos: ['2D'] },
    });
  });

  it('en preventa solo están las que hoy se venden antes del estreno', async () => {
    const estreno = enDias(5).slice(0, 10);
    const conPreventa = { fecha_estreno: estreno, precio_preventa: 500, dias_preventa: 10 };
    const enPreventa = TestBed.inject(FuncionService).getPeliculasEnPreventa();
    servidor.expectOne('/api/funciones').flush([
      funcion({ pelicula_id: 'si', con_preventa: true, inicio: enDias(8), peliculas: conPreventa as never }),
      funcion({ pelicula_id: 'no', con_preventa: false, inicio: enDias(8), peliculas: conPreventa as never }),
    ]);
    expect([...(await enPreventa)]).toEqual(['si']);
  });

  it('"esta y las siguientes" son las activas de la serie desde esa función, aunque alguna cambió de película', async () => {
    const base = funcion({ id: 'base', inicio: enDias(3) });
    const serie = TestBed.inject(FuncionService).getSerieDesde(base);
    servidor.expectOne('/api/admin/funciones').flush([
      funcion({ id: 'anterior', inicio: enDias(1) }),
      base,
      funcion({ id: 'cancelada', inicio: enDias(4), activa: false }),
      funcion({ id: 'de-otra-pelicula', inicio: enDias(4), pelicula_id: 'p2' }),
      funcion({ id: 'de-otra-serie', inicio: enDias(4), serie_id: 's2' }),
    ]);
    expect((await serie).map((f) => f.id)).toEqual(['base', 'de-otra-pelicula']);
  });

  it('modificar manda el id en la dirección y no en los datos', async () => {
    const datos = {
      pelicula_id: 'p1', formato: '2D', idioma: 'castellano', precio_base: 1000, con_preventa: false,
      alcance: 'una', fechas: ['2027-01-10'], hora: '20:00',
    } as const;
    const cantidad = TestBed.inject(FuncionService).modificarVarias({ ...datos, fechas: [...datos.fechas], funcion_id: 'f1' });
    const pedido = servidor.expectOne({ method: 'PUT', url: '/api/admin/funciones/f1' });
    expect(pedido.request.body).toEqual(datos); // la API rechaza los campos de más
    pedido.flush({ cantidad: 1 });
    expect(await cantidad).toBe(1);
  });

  it('la configuración se guarda toda en un pedido', () => {
    const valores = [{ clave: 'recargo_vip', valor: 900 }, { clave: 'minutos_reserva', valor: 5 }];
    TestBed.inject(ConfiguracionService).guardar(valores);
    const pedido = servidor.expectOne({ method: 'PUT', url: '/api/admin/configuracion' });
    expect(pedido.request.body).toEqual({ valores });
    pedido.flush(null);
  });

  it('la imagen viaja como archivo, en el campo que espera la API', () => {
    const archivo = new File(['x'], 'poster.png', { type: 'image/png' });
    TestBed.inject(ImagenService).subir('peliculas', archivo);
    const pedido = servidor.expectOne('/api/admin/imagenes?carpeta=peliculas');
    expect((pedido.request.body as FormData).get('archivo')).toBeInstanceOf(File);
    pedido.flush({});
  });
});
