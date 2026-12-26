import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { AuthModule } from '../auth/auth.module.js';
import { CambiosInterceptor } from './cambios.interceptor.js';
import { DemoController } from './demo.controller.js';
import { DemoMiddleware } from './demo.middleware.js';
import { DemoService } from './demo.service.js';

@Module({
  imports: [AuthModule], // por CuentasInicialesService
  controllers: [DemoController],
  providers: [DemoService, { provide: APP_INTERCEPTOR, useClass: CambiosInterceptor }],
})
export class DemoModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    consumer.apply(DemoMiddleware).forRoutes('{*ruta}'); // todas
  }
}
