import { Module } from '@nestjs/common';
import { LogModule } from '../log/log.module.js';
import { CodigoEjemploService } from './codigo-ejemplo.service.js';
import { EntregarCandyController, ValidarEntradaController } from './validacion.controller.js';
import { ValidacionService } from './validacion.service.js';

@Module({
  imports: [LogModule],
  controllers: [ValidarEntradaController, EntregarCandyController],
  providers: [ValidacionService, CodigoEjemploService],
})
export class ValidacionModule {}
