import { randomUUID } from 'node:crypto';
import { EntityManager, LessThan, MoreThan } from 'typeorm';
import { FuncionEntidad } from '../funciones/funcion.entity.js';
import { calcularFinBloqueo } from '../funciones/horarios.js';
import { PeliculaEntidad } from '../peliculas/pelicula.entity.js';

const MINUTO = 60_000;

// Una función que empieza en media hora (en múltiplos de 5 minutos), sea la hora que sea: sus entradas se pueden validar desde ya.
// Devuelve null si la sala está ocupada en ese horario.
export async function crearFuncionPorEmpezar(
  manager: EntityManager,
  pelicula: PeliculaEntidad,
  salaId: string,
): Promise<FuncionEntidad | null> {
  const inicio = new Date(Math.ceil((Date.now() + 30 * MINUTO) / (5 * MINUTO)) * 5 * MINUTO);
  const finBloqueo = calcularFinBloqueo(inicio, pelicula.duracionMinutos);
  const ocupada = await manager.existsBy(FuncionEntidad, {
    salaId,
    activa: true,
    inicio: LessThan(finBloqueo),
    finBloqueo: MoreThan(inicio),
  });
  if (ocupada) return null;

  return manager.save(
    manager.create(FuncionEntidad, {
      peliculaId: pelicula.id,
      salaId,
      serieId: randomUUID(),
      inicio,
      finBloqueo,
      idioma: 'castellano',
      precioBase: 5500,
      conPreventa: false,
      activa: true,
    }),
  );
}
