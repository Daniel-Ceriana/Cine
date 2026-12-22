import { DataSource } from 'typeorm';
import { validarVariables } from '../configuracion/variables-entorno.js';
import { opcionesBaseDeDatos } from './opciones.js';

// Lo usa SOLO la línea de comandos de TypeORM (npm run migraciones:aplicar / revertir / ver), que corre fuera de Nest
// y por eso no tiene @nestjs/config. Lee api/.env con la función que trae Node (sin librerías); en Render no hay
// archivo y las variables ya están cargadas en el entorno.
try {
  process.loadEnvFile('.env');
} catch {
  // sin .env: se usan las variables del entorno
}

const { DATABASE_URL } = validarVariables(process.env);

export default new DataSource(opcionesBaseDeDatos(DATABASE_URL));
