import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { LogModule } from '../log/log.module.js';
import { SalaEntidad } from './sala.entity.js';
import { AdminSalasController, SalasController } from './salas.controller.js';
import { SalasService } from './salas.service.js';

@Module({
  imports: [TypeOrmModule.forFeature([SalaEntidad]), LogModule],
  controllers: [SalasController, AdminSalasController],
  providers: [SalasService],
})
export class SalasModule {}
