import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AlertaEstreno } from './alerta-estreno.entity.js';
import { AlertasService } from './alertas.service.js';
import { AvisosController } from './avisos.controller.js';
import { Notificacion } from './notificacion.entity.js';
import { NotificacionesService } from './notificaciones.service.js';

@Module({
  imports: [TypeOrmModule.forFeature([Notificacion, AlertaEstreno])],
  controllers: [AvisosController],
  providers: [AlertasService, NotificacionesService],
})
export class AvisosModule {}
