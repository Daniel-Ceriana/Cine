import type { DataSourceOptions } from 'typeorm';
import { LogActividad } from '../log/log-actividad.entity.js';
import { Inicial1797897600000 } from './migraciones/1797897600000-Inicial.js';

// Configuración de TypeORM que comparten la API (app.module.ts) y los comandos de migración (data-source.ts), para
// que las dos usen exactamente la misma base, entidades y migraciones.
// Las entidades y migraciones se listan a mano (en vez de buscarlas por carpeta): se ve de un vistazo qué hay.
export function opcionesBaseDeDatos(url: string): DataSourceOptions {
  return {
    type: 'postgres',
    url,
    entities: [LogActividad],
    migrations: [Inicial1797897600000],
    migrationsTableName: 'migraciones', // tabla donde TypeORM anota qué migraciones ya se aplicaron
    migrationsRun: true, // al arrancar, la API aplica las migraciones pendientes (así se publican solas en Render)
    synchronize: false, // NUNCA crear tablas a partir de las entidades: la estructura la definen solo las migraciones
  };
}
