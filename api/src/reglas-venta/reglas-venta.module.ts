import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { LogModule } from '../log/log.module.js';
import { ReglaVenta } from './regla-venta.entity.js';
import { AdminReglasVentaController, ReglasVentaController } from './reglas-venta.controller.js';
import { ReglasVentaService } from './reglas-venta.service.js';

@Module({
  imports: [TypeOrmModule.forFeature([ReglaVenta]), LogModule],
  controllers: [ReglasVentaController, AdminReglasVentaController],
  providers: [ReglasVentaService],
})
export class ReglasVentaModule {}
