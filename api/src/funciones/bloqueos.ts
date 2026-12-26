import type { FormatoSala } from '@picture-house/compartido';
import { EntityManager, FindOptionsWhere, In } from 'typeorm';
import { SalaEntidad } from '../salas/sala.entity.js';
import { FuncionEntidad } from './funcion.entity.js';

// Bloquear una fila (SELECT ... FOR UPDATE) hace que otra transacción que quiera tocarla ESPERE a que termine esta. Sin eso,
// dos admin verían la misma sala libre a la vez.
//
// Regla para no trabarse mutuamente (deadlock: A espera a B y B espera a A): todas las transacciones bloquean en este orden:
//   película -> salas (por número) -> funciones -> compras -> usuarios (por id)

// Salas activas de un formato (o todas). "for no key update" frena a otro que bloquee igual, pero no a quien solo inserta
// una fila que apunta a la sala.
export function bloquearSalas(manager: EntityManager, formato?: FormatoSala): Promise<SalaEntidad[]> {
  return manager.getRepository(SalaEntidad).find({
    where: formato ? { formato, activa: true } : {},
    order: { numero: 'ASC' },
    lock: { mode: 'for_no_key_update' },
  });
}

// Funciones bloqueadas, con su película y su sala. Son dos consultas porque Postgres no deja bloquear filas traídas con un
// LEFT JOIN, que es como TypeORM carga las relaciones.
export async function bloquearFunciones(
  manager: EntityManager,
  where: FindOptionsWhere<FuncionEntidad>,
): Promise<FuncionEntidad[]> {
  const funciones = manager.getRepository(FuncionEntidad);
  const bloqueadas = await funciones.find({ where, order: { id: 'ASC' }, lock: { mode: 'pessimistic_write' } });
  if (bloqueadas.length === 0) return [];
  return funciones.find({
    where: { id: In(bloqueadas.map((f) => f.id)) },
    relations: { pelicula: true, sala: true },
    order: { inicio: 'ASC' },
  });
}
