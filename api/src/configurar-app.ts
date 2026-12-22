import { INestApplication, ValidationPipe } from '@nestjs/common';
import { ErroresFilter } from './comun/errores/errores.filter.js';
import { opcionesValidacion } from './comun/errores/validacion.js';

// Lo que vale para TODA la API. Está aparte de main.ts para que las pruebas e2e armen la app exactamente igual.
export function configurarApp(app: INestApplication): void {
  app.setGlobalPrefix('api'); // todas las rutas empiezan con /api (Vercel reenvía /api a Render)
  app.useGlobalPipes(new ValidationPipe(opcionesValidacion)); // valida cada pedido contra su DTO
  app.useGlobalFilters(new ErroresFilter()); // todo error sale como { mensaje, campo? }
}
