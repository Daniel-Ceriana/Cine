import { INestApplication, ValidationPipe } from '@nestjs/common';
import helmet from 'helmet';
import { ErroresFilter } from './comun/errores/errores.filter.js';
import { opcionesValidacion } from './comun/errores/validacion.js';
import { ModeracionPipe } from './moderacion/moderacion.pipe.js';

// Lo que vale para TODA la API. Está aparte de main.ts para que las pruebas e2e armen la app exactamente igual.
export function configurarApp(app: INestApplication): void {
  // Encabezados que le dicen al navegador qué no permitir (mostrar la API dentro de otra página, adivinar el tipo de un archivo...) y
  // que sacan el que cuenta con qué está hecha. Los de la web están en web/vercel.json.
  app.use(helmet());
  app.setGlobalPrefix('api'); // todas las rutas empiezan con /api (Vercel reenvía /api a Render)
  // En orden: primero valida cada pedido contra su DTO y después revisa los textos. El segundo se le pide a Nest (app.get) porque
  // necesita que le inyecten su servicio.
  app.useGlobalPipes(new ValidationPipe(opcionesValidacion), app.get(ModeracionPipe));
  app.useGlobalFilters(new ErroresFilter()); // todo error sale como { mensaje, campo? }
}
