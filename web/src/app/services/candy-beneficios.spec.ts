import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ComboConItems } from '../modelos/combo-model';
import { ComboService } from './combo-service';
import { CreditoService } from './credito-service';
import { CuponService } from './cupon-service';
import { ProductoService } from './producto-service';
import { PromocionService } from './promocion-service';
import { PuntosService } from './puntos-service';

describe('servicios del candy y los beneficios contra la API', () => {
  let servidor: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    servidor = TestBed.inject(HttpTestingController);
  });
  afterEach(() => servidor.verify());

  it('el cliente usa las rutas públicas y el admin las suyas', () => {
    TestBed.inject(ProductoService).getCatalogoActivo();
    TestBed.inject(ProductoService).getAll();
    TestBed.inject(ComboService).getActivos();
    TestBed.inject(ComboService).getAll();
    for (const url of ['/api/candy', '/api/admin/productos', '/api/combos', '/api/admin/combos']) {
      servidor.expectOne(url).flush([]);
    }
  });

  it('activar un combo manda solo los campos que la API acepta, con sus productos', async () => {
    const combo = {
      id: 'c1', nombre: 'Combo Pareja', descripcion: null, precio: 9000, imagen_url: 'u', activo: false, destacado: true,
      orden: 3, created_at: '2026-12-01',
      combo_items: [{ id: 'i1', producto_id: 'p1', cantidad: 2, productos: { nombre: 'Gaseosa' } }],
    } as unknown as ComboConItems;
    const cambio = TestBed.inject(ComboService).cambiarActivo(combo, true);
    const pedido = servidor.expectOne({ method: 'PUT', url: '/api/admin/combos/c1' });
    expect(pedido.request.body).toEqual({
      nombre: 'Combo Pareja', descripcion: null, precio: 9000, imagen_url: 'u', activo: true, destacado: true,
      items: [{ producto_id: 'p1', cantidad: 2 }],
    });
    pedido.flush(combo);
    await cambio;
  });

  it('mover con las flechas es un solo pedido con la lista completa', async () => {
    const cambio = TestBed.inject(ProductoService).ordenar(['b', 'a', 'c']);
    const pedido = servidor.expectOne({ method: 'PUT', url: '/api/admin/productos/orden' });
    expect(pedido.request.body).toEqual({ ids: ['b', 'a', 'c'] });
    pedido.flush(null);
    await cambio;
  });

  it('sin cupón que corresponda, mi cupón es null', async () => {
    const cupon = TestBed.inject(CuponService).getMio();
    servidor.expectOne('/api/usuarios/yo/cupon').flush({ cupon: null });
    expect(await cupon).toBeNull();
  });

  it('el costo de canjear una entrada sale de las recompensas activas, y sin ninguna es null', async () => {
    const puntos = TestBed.inject(PuntosService);
    const activo = puntos.getCostoEntrada();
    servidor.expectOne('/api/recompensas').flush([{ id: 'r', tipo: 'entrada', costo_puntos: 5000, activa: true }]);
    expect(await activo).toBe(5000);

    const inactivo = puntos.getCostoEntrada();
    servidor.expectOne('/api/recompensas').flush([]);
    expect(await inactivo).toBeNull();
  });

  it('los historiales son los de la sesión: no se manda ningún id', () => {
    TestBed.inject(PuntosService).getMovimientos();
    TestBed.inject(CreditoService).getMovimientos();
    servidor.expectOne('/api/usuarios/yo/puntos').flush([]);
    servidor.expectOne('/api/usuarios/yo/credito').flush([]);
  });

  it('el 2x1 se prende y se apaga por día', async () => {
    const cambio = TestBed.inject(PromocionService).cambiar(2, true);
    const pedido = servidor.expectOne({ method: 'PUT', url: '/api/admin/promociones-2x1/2' });
    expect(pedido.request.body).toEqual({ activa: true });
    pedido.flush({ dia_semana: 2, activa: true });
    expect(await cambio).toEqual({ dia_semana: 2, activa: true });
  });
});
