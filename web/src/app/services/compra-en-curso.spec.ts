import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ErrorApi } from '../interceptores/error-api';
import { ButacaOcupada, CalculoCompra, CambioButaca, CompraDetalle, EleccionCompra, Reserva } from '../modelos/compra-model';
import { Auth } from './auth';
import { ButacaService } from './butaca-service';
import { CompraEnCurso } from './compra-en-curso';
import { MapaEnVivo } from './mapa-en-vivo';
import { ReservaService } from './reserva-service';

const NADA: EleccionCompra = { productos: [], combos: [], usar_puntos: false, puntos_a_mano: null, usar_credito: false };
const calculo = (a_pagar: number) => ({ a_pagar, huella: `h${a_pagar}` }) as CalculoCompra;
const reservaCon = (cambios: Partial<Reserva> = {}): Reserva => ({
  id: 'r1',
  funcion_id: 'f1',
  estado: 'vigente',
  segundos: 300,
  butacas: ['A1', 'A2'],
  con_cuenta: false,
  eleccion: NADA,
  calculo: calculo(10_000),
  compra: null,
  ...cambios,
});

describe('CompraEnCurso', () => {
  // La API, de mentira: cada prueba dice qué contesta
  const api = { calcular: vi.fn(), crear: vi.fn(), ver: vi.fn(), cambiarButacas: vi.fn(), elegir: vi.fn(), pasarAMiCuenta: vi.fn(), pagar: vi.fn(), soltar: vi.fn() };
  const sesion = signal(false);
  let ocupadas: ButacaOcupada[];
  let avisar: (cambios: CambioButaca[]) => void;
  let compra: CompraEnCurso;

  const pasar = async (ms: number) => {
    await vi.advanceTimersByTimeAsync(ms);
    TestBed.tick(); // corre los effects
  };
  // Como entrar a la pantalla (o recargarla): estado nuevo, con lo que haya en la pestaña
  const entrar = async () => {
    TestBed.resetTestingModule();
    const butacas = {
      getOcupadas: async () => ocupadas,
      escuchar: (_id: string, alCambiar: typeof avisar) => ((avisar = alCambiar), () => {}),
    };
    TestBed.configureTestingModule({
      providers: [
        MapaEnVivo,
        CompraEnCurso,
        { provide: ReservaService, useValue: api },
        { provide: ButacaService, useValue: butacas },
        { provide: Auth, useValue: { haySesion: sesion, perfil: () => ({ nombre: 'Ana' }), refrescarPerfil: vi.fn() } },
      ],
    });
    compra = TestBed.inject(CompraEnCurso);
    await compra.iniciar('f1');
    await TestBed.inject(MapaEnVivo).abrir('f1');
    TestBed.tick();
  };
  const reservar = async () => {
    api.crear.mockResolvedValue(reservaCon());
    compra.alternarButaca('A1');
    compra.alternarButaca('A2');
    expect(await compra.reservar()).toBe(true);
    TestBed.tick();
  };

  beforeEach(async () => {
    vi.useFakeTimers();
    vi.resetAllMocks();
    sessionStorage.clear();
    sesion.set(false);
    ocupadas = [];
    api.calcular.mockResolvedValue(calculo(5000));
    api.soltar.mockResolvedValue(undefined);
    await entrar();
  });
  afterEach(() => vi.useRealTimers());

  it('varios toques seguidos son un solo pedido, con lo último', async () => {
    for (const b of ['A2', 'A1', 'A3']) compra.alternarButaca(b);
    expect(compra.calculando()).toBe(true);
    await pasar(300);
    expect(api.calcular).toHaveBeenCalledExactlyOnceWith('f1', ['A1', 'A2', 'A3'], NADA);
    expect(compra.calculando()).toBe(false);
  });

  it('una respuesta vieja que llega tarde no pisa lo nuevo', async () => {
    await reservar();
    const conCandy = (cantidad: number) => ({ ...NADA, productos: [{ producto_id: 'p1', cantidad }] });
    let contestar!: (r: Reserva) => void;
    api.elegir.mockReturnValueOnce(new Promise((ok) => (contestar = ok)));
    compra.elegir(conCandy(1));
    await pasar(300);
    compra.elegir(conCandy(2));
    await pasar(300);
    expect(api.elegir).toHaveBeenCalledTimes(1); // el segundo espera su turno

    api.elegir.mockResolvedValueOnce(reservaCon({ eleccion: conCandy(2), calculo: calculo(12_000) }));
    contestar(reservaCon({ eleccion: conCandy(1), calculo: calculo(11_000) }));
    await pasar(0);
    expect(compra.eleccion().productos[0].cantidad).toBe(2);
    expect(compra.calculo()!.a_pagar).toBe(12_000);
  });

  it('recargar no pierde nada', async () => {
    await reservar();
    compra.datos.set({ nombre: 'Vera', email: 'v@example.com', mayor_declarado: false });
    TestBed.tick();
    api.ver.mockResolvedValue(reservaCon({ segundos: 120 }));
    await entrar();
    expect(api.ver).toHaveBeenCalledWith('r1');
    expect(compra.butacas()).toEqual(['A1', 'A2']);
    expect(compra.segundos()).toBe(120);
    expect(compra.datos().nombre).toBe('Vera');
  });

  it('al volver de iniciar sesión, la reserva pasa a la cuenta', async () => {
    await reservar();
    sesion.set(true);
    api.ver.mockResolvedValue(reservaCon());
    api.pasarAMiCuenta.mockResolvedValue(reservaCon({ con_cuenta: true, calculo: calculo(8000) }));
    await entrar();
    expect(compra.reserva()!.con_cuenta).toBe(true);
    expect(compra.calculo()!.a_pagar).toBe(8000);
    expect(compra.aviso()!.tipo).toBe('bien');
  });

  it('si ganan una butaca al reservar, se saca esa y quedan las demás', async () => {
    api.crear.mockRejectedValue(new ErrorApi('La butaca A2 ya no está disponible.', 409, undefined, 'butacas_ocupadas', ['A2']));
    compra.alternarButaca('A1');
    compra.alternarButaca('A2');
    expect(await compra.reservar()).toBe(false);
    expect(compra.butacas()).toEqual(['A1']);
    expect(compra.aviso()!.texto).toContain('la butaca A2');
  });

  it('el mapa en vivo saca la butaca que tomó otra persona, pero no las mías', async () => {
    await reservar();
    avisar([{ codigo: 'A1', estado: 'reservada', segundos: 300 }, { codigo: 'A2', estado: 'reservada', segundos: 300 }]);
    TestBed.tick();
    expect(compra.butacas()).toEqual(['A1', 'A2']);

    compra.alternarButaca('A3'); // todavía sin reservar
    avisar([{ codigo: 'A3', estado: 'reservada', segundos: 300 }]);
    TestBed.tick();
    expect(compra.butacas()).toEqual(['A1', 'A2']);
    expect(compra.aviso()!.texto).toContain('A3');
  });

  it('al vencer conserva las butacas, y se vuelven a tomar sobre la misma reserva', async () => {
    await reservar();
    avisar([{ codigo: 'A1', estado: 'reservada', segundos: 301 }]); // el mapa la libera un instante después que la pantalla
    await pasar(300_000);
    expect(compra.vencida()).toBe(true);
    expect(compra.butacas()).toEqual(['A1', 'A2']);

    api.cambiarButacas.mockResolvedValue(reservaCon());
    expect(await compra.reservar()).toBe(true);
    expect(api.cambiarButacas).toHaveBeenCalledWith('r1', ['A1', 'A2']);
    expect(compra.vigente()).toBe(true);
  });

  it('si cambió la cuenta no se cobra: se muestra la nueva, y se paga con su huella', async () => {
    await reservar();
    api.pagar.mockRejectedValueOnce(new ErrorApi('Cambió el precio', 409, undefined, 'calculo_cambiado'));
    api.ver.mockResolvedValue(reservaCon({ calculo: calculo(12_000) }));
    expect(await compra.pagar()).toBe(false);
    expect(compra.calculo()!.a_pagar).toBe(12_000);
    expect(compra.aviso()!.texto).toBe('Cambió el precio');

    api.pagar.mockResolvedValue({ codigo: 'K7Q2-9XMD' } as CompraDetalle);
    expect(await compra.pagar()).toBe(true);
    expect(api.pagar.mock.lastCall![1]).toBe('h12000');
    expect(compra.pagada()!.codigo).toBe('K7Q2-9XMD');
  });

  it('si falla la conexión al pagar, sigue todo como estaba', async () => {
    await reservar();
    api.pagar.mockRejectedValue(new ErrorApi('No se pudo conectar', 0));
    expect(await compra.pagar()).toBe(false);
    expect(compra.vigente()).toBe(true);
    expect(compra.butacas()).toEqual(['A1', 'A2']);
  });

  it('abandonar suelta las butacas y no deja nada guardado', async () => {
    await reservar();
    await compra.soltar();
    expect(api.soltar).toHaveBeenCalledWith('r1');
    TestBed.tick();
    api.ver.mockClear();
    await entrar();
    expect(api.ver).not.toHaveBeenCalled();
    expect(compra.butacas()).toEqual([]);
  });
});
