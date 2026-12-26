import { NestFactory } from '@nestjs/core';
import { DataSource } from 'typeorm';
import { AppModule } from '../app.module.js';
import { momentoLegible } from '../comun/fechas-ar.js';
import { FuncionEntidad } from '../funciones/funcion.entity.js';
import { cargarDatos, exigirBaseLocal } from './cargar-datos.js';

// npm run datos -w api
// Arma la aplicación sin abrir el servidor (createApplicationContext): aplica las migraciones y crea las cuentas demo, igual
// que al arrancar, y después carga los datos.
try {
  process.loadEnvFile('.env');
} catch {
  // sin .env: se usan las variables del entorno
}

try {
  // ANTES de conectarse: conectarse ya aplicaría las migraciones
  exigirBaseLocal(process.env.DATABASE_URL ?? '');
  const app = await NestFactory.createApplicationContext(AppModule, { logger: ['error', 'warn'] });
  const base = app.get(DataSource);
  const { peliculas, funciones, compras, productos, combos, funcionConVentas, porEmpezar } = await cargarDatos(base);
  const f = await base.getRepository(FuncionEntidad).findOneOrFail({
    where: { id: funcionConVentas },
    relations: { pelicula: true, sala: true },
  });
  console.log(`Datos de prueba cargados: ${peliculas} películas, ${funciones} funciones y ${compras} compras.`);
  console.log(`Candy: ${productos} productos y ${combos} combos. Con 2x1, los martes y miércoles.`);
  console.log(`Para probar la cancelación: "${f.pelicula.nombre}", ${momentoLegible(f.inicio)}, sala ${f.sala.numero}.`);
  console.log(`Para probar la validación (desde ahora y por unas 2 horas): ${porEmpezar.conCandy}, que también tiene candy, y ${porEmpezar.sinCandy}.`);
  await app.close();
} catch (e) {
  console.error((e as Error).message);
  process.exitCode = 1;
}
