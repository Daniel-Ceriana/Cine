import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import type { EntityManager } from 'typeorm';
import { LogActividad } from './log-actividad.entity.js';
import { Actor, LogService } from './log.service.js';

// Repositorio falso: en vez de escribir en la base, anota lo que le piden
function repositorioFalso() {
  return {
    create: vi.fn((datos: Partial<LogActividad>) => datos),
    save: vi.fn(async (datos: Partial<LogActividad>) => datos),
  };
}

const admin: Actor = { id: 'u1', nombre: 'Ana Pérez', rol: 'admin' };
const cliente: Actor = { id: 'u2', nombre: 'Juan Gómez', rol: 'cliente' };

describe('LogService', () => {
  let servicio: LogService;
  let repositorio: ReturnType<typeof repositorioFalso>;

  beforeEach(async () => {
    repositorio = repositorioFalso();
    // Módulo de prueba: igual que LogModule, pero el repositorio real se reemplaza por el falso
    const modulo = await Test.createTestingModule({
      providers: [LogService, { provide: getRepositoryToken(LogActividad), useValue: repositorio }],
    }).compile();
    servicio = modulo.get(LogService);
  });

  it('registra una acción del personal con el nombre y el rol del momento', async () => {
    await servicio.registrar({
      actor: admin,
      accion: 'crear',
      entidad: 'pelicula',
      entidadId: 'p1',
      descripcion: 'Creó la película Dune',
    });
    expect(repositorio.save).toHaveBeenCalledWith({
      usuarioId: 'u1',
      usuarioNombre: 'Ana Pérez',
      usuarioRol: 'admin',
      accion: 'crear',
      entidad: 'pelicula',
      entidadId: 'p1',
      descripcion: 'Creó la película Dune',
      detalle: null,
    });
  });

  it('no registra lo que hace un cliente', async () => {
    await servicio.registrar({ actor: cliente, accion: 'cancelar', entidad: 'compra', descripcion: 'Canceló' });
    expect(repositorio.save).not.toHaveBeenCalled();
  });

  it('sí registra un cambio de rol aunque lo haga un cliente', async () => {
    await servicio.registrar({ actor: cliente, accion: 'cambiar_rol', entidad: 'empleado', descripcion: 'Cambió' });
    expect(repositorio.save).toHaveBeenCalledOnce();
  });

  it('dentro de una transacción escribe con el manager que recibe, no con el repositorio normal', async () => {
    const repositorioDeLaTransaccion = repositorioFalso();
    const manager = { getRepository: vi.fn(() => repositorioDeLaTransaccion) } as unknown as EntityManager;

    await servicio.registrar({ actor: admin, accion: 'modificar', entidad: 'sala', descripcion: 'Modificó' }, manager);

    expect(repositorioDeLaTransaccion.save).toHaveBeenCalledOnce();
    expect(repositorio.save).not.toHaveBeenCalled();
  });
});
