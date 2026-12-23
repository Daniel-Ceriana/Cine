import type { DataSourceOptions } from 'typeorm';
import { Sesion } from '../auth/sesion.entity.js';
import { LogActividad } from '../log/log-actividad.entity.js';
import { Usuario } from '../usuarios/usuario.entity.js';
import { Inicial1797897600000 } from './migraciones/1797897600000-Inicial.js';
import { Cuentas1798070400000 } from './migraciones/1798070400000-Cuentas.js';

// Configuración de TypeORM que comparten la API (app.module.ts) y los comandos de migración (data-source.ts), para
// que las dos usen exactamente la misma base, entidades y migraciones.
// Las entidades y migraciones se listan a mano (en vez de buscarlas por carpeta): se ve de un vistazo qué hay.
export function opcionesBaseDeDatos(url: string): DataSourceOptions {
  return {
    type: 'postgres',
    url,
    entities: [LogActividad, Usuario, Sesion],
    migrations: [Inicial1797897600000, Cuentas1798070400000],
    migrationsTableName: 'migraciones', // tabla donde TypeORM anota qué migraciones ya se aplicaron
    migrationsRun: true, // al arrancar, la API aplica las migraciones pendientes (así se publican solas en Render)
    synchronize: false, // NUNCA crear tablas a partir de las entidades: la estructura la definen solo las migraciones
  };
}
