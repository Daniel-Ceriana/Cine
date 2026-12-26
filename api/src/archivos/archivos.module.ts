import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { LogModule } from '../log/log.module.js';
import { ArchivosService } from './archivos.service.js';
import { ImagenEntidad } from './imagen.entity.js';
import { ImagenesController } from './imagenes.controller.js';
import { ImagenesService } from './imagenes.service.js';

@Module({
  imports: [TypeOrmModule.forFeature([ImagenEntidad]), LogModule],
  controllers: [ImagenesController],
  providers: [ArchivosService, ImagenesService],
  exports: [ImagenesService],
})
export class ArchivosModule {}
