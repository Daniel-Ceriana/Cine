import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module.js';
import { configurarApp } from './configurar-app.js';
import type { VariablesEntorno } from './configuracion/variables-entorno.js';

async function bootstrap() {
  // Crea la aplicación a partir del módulo raíz: Nest instancia los módulos, providers y controladores
  const app = await NestFactory.create(AppModule);
  configurarApp(app);

  // Swagger: documentación interactiva en /api/docs, armada a partir de los controladores y sus decoradores @Api...
  const documento = SwaggerModule.createDocument(
    app,
    new DocumentBuilder()
      .setTitle('Picture House API')
      .setDescription('API del sistema de venta de entradas del cine. Los errores vienen como { mensaje, campo? }.')
      .setVersion('0.4.0')
      .addBearerAuth() // botón "Authorize": pegar ahí el `token` que devuelve el login
      .build(),
  );
  SwaggerModule.setup('api/docs', app, documento);

  // Avisa a Nest cuando Render apaga el servicio, para cerrar la conexión a la base prolijamente
  app.enableShutdownHooks();

  const config = app.get<ConfigService<VariablesEntorno, true>>(ConfigService);
  await app.listen(config.get('PORT', { infer: true }));
}
await bootstrap();
