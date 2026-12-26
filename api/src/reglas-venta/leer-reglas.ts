import { EntityManager } from 'typeorm';
import { ReglaVenta } from './regla-venta.entity.js';

type Regla = 'max_butacas_por_compra' | 'max_unidades_candy' | 'recargo_vip' | 'minutos_reserva' | 'horas_cancelacion';

// Las reglas como un objeto: reglas.recargo_vip. Las cinco existen siempre (las crea la primera migración y no se borran)
export async function leerReglas(manager: EntityManager): Promise<Record<Regla, number>> {
  const reglas = await manager.find(ReglaVenta);
  return Object.fromEntries(reglas.map((r) => [r.clave, r.valor])) as Record<Regla, number>;
}
