import { TestBed } from '@angular/core/testing';
import type { ButacaOcupada, CambioButaca } from '../modelos/compra-model';
import { ButacaService } from './butaca-service';
import { MapaEnVivo } from './mapa-en-vivo';

describe('mapa en vivo', () => {
  const cerrar = vi.fn();
  const getOcupadas = vi.fn<(id: string) => Promise<ButacaOcupada[]>>();
  let avisar: (cambios: CambioButaca[]) => void; // lo que manda el servidor por la conexión en vivo
  let conectar: () => void;
  let mapa: MapaEnVivo;
  const estados = () => Object.fromEntries(mapa.ocupadas().map((o) => [o.codigo, o.estado]));

  beforeEach(() => {
    vi.resetAllMocks();
    vi.useFakeTimers(); // el reloj lo mueve la prueba
    getOcupadas.mockResolvedValue([{ codigo: 'A1', estado: 'vendida', segundos: null }]);
    TestBed.configureTestingModule({
      providers: [
        MapaEnVivo,
        {
          provide: ButacaService,
          useValue: {
            getOcupadas,
            escuchar: (_id: string, alCambiar: typeof avisar, alConectar: () => void) => {
              [avisar, conectar] = [alCambiar, alConectar];
              return cerrar;
            },
          },
        },
      ],
    });
    mapa = TestBed.inject(MapaEnVivo);
  });
  afterEach(() => vi.useRealTimers());

  it('suma y saca butacas a medida que avisan', async () => {
    await mapa.abrir('f1');
    avisar([{ codigo: 'B1', estado: 'reservada', segundos: 60 }]);
    expect(estados()).toEqual({ A1: 'vendida', B1: 'reservada' });
    avisar([{ codigo: 'B1', estado: 'libre', segundos: null }]);
    expect(estados()).toEqual({ A1: 'vendida' });
  });

  it('una reserva que vence se libera sola; una vendida, nunca', async () => {
    await mapa.abrir('f1');
    avisar([{ codigo: 'B1', estado: 'reservada', segundos: 60 }]);
    vi.advanceTimersByTime(58_000);
    expect(estados()).toEqual({ A1: 'vendida', B1: 'reservada' });
    vi.advanceTimersByTime(3_000);
    expect(estados()).toEqual({ A1: 'vendida' });
  });

  it('un aviso que llega mientras viaja la lista no se pierde: es más nuevo que ella', async () => {
    let contestar!: (lista: ButacaOcupada[]) => void;
    getOcupadas.mockReturnValue(new Promise((ok) => (contestar = ok)));
    const abierto = mapa.abrir('f1');
    avisar([{ codigo: 'B1', estado: 'libre', segundos: null }]);
    contestar([{ codigo: 'B1', estado: 'reservada', segundos: 60 }]); // la lista salió antes de que la soltaran
    await abierto;
    expect(estados()).toEqual({});
  });

  it('al reconectar pide la lista de nuevo: lo que pasó durante el corte no se avisó', async () => {
    await mapa.abrir('f1');
    getOcupadas.mockResolvedValue([{ codigo: 'C1', estado: 'vendida', segundos: null }]);
    conectar();
    await vi.advanceTimersByTimeAsync(0);
    expect(estados()).toEqual({ C1: 'vendida' });
  });

  it('si al reconectar falla la lista, queda lo que se sabía', async () => {
    await mapa.abrir('f1');
    getOcupadas.mockRejectedValue(new Error('sin conexión'));
    conectar();
    await vi.advanceTimersByTimeAsync(0);
    expect(estados()).toEqual({ A1: 'vendida' });
  });

  it('la primera vez sí falla: la pantalla tiene que poder ofrecer reintentar', async () => {
    getOcupadas.mockRejectedValue(new Error('sin conexión'));
    await expect(mapa.abrir('f1')).rejects.toThrow('sin conexión');
    await mapa.abrir('f1').catch(() => {});
    expect(cerrar).toHaveBeenCalledTimes(1); // al reintentar no quedan dos conexiones abiertas
  });

  it('al salir de la pantalla deja de escuchar', async () => {
    await mapa.abrir('f1');
    TestBed.resetTestingModule();
    expect(cerrar).toHaveBeenCalled();
  });
});
