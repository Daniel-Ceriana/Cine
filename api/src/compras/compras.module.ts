import { Module } from '@nestjs/common';
import { LogModule } from '../log/log.module.js';
import { CancelacionesService } from './cancelaciones.service.js';

// Por ahora solo la compensación al cancelar. Las rutas de la compra llegan en P5e.
@Module({
  imports: [LogModule],
  providers: [CancelacionesService],
  exports: [CancelacionesService],
})
export class ComprasModule {}
