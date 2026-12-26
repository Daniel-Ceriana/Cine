import { ConflictException } from '@nestjs/common';
import type { FotoLog } from '../log/log.service.js';

interface Ordenable {
  id: string;
  nombre: string;
  orden: number;
}

// Pone 1, 2, 3... según la lista de ids que mandó el admin. Las filas tienen que venir bloqueadas y ser todas las que se ordenan
// juntas: si alguien agregó o borró una mientras tanto, la lista ya no coincide y se avisa en vez de dejar un orden a medias.
export function reordenar<T extends Ordenable>(filas: T[], ids: string[]): T[] {
  const porId = new Map(filas.map((f) => [f.id, f]));
  if (ids.length !== filas.length || ids.some((id) => !porId.has(id))) {
    throw new ConflictException({
      mensaje: 'La lista cambió mientras la ordenabas. Volvé a intentar.',
    });
  }
  return ids.map((id, i) => Object.assign(porId.get(id)!, { orden: i + 1 }));
}

// 'Pochoclos, Bebidas, Golosinas', para que en el log se lea qué cambió
export function fotoOrden(filas: Ordenable[]): FotoLog {
  const enOrden = [...filas].sort((a, b) => a.orden - b.orden || a.nombre.localeCompare(b.nombre));
  return { orden: enOrden.map((f) => f.nombre).join(', ') };
}
