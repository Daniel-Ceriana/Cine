import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ReseniaEntidad } from './resenia.entity.js';
import { ReseniasController } from './resenias.controller.js';
import { ReseniasService } from './resenias.service.js';

@Module({
  imports: [TypeOrmModule.forFeature([ReseniaEntidad])],
  controllers: [ReseniasController],
  providers: [ReseniasService],
})
export class ReseniasModule {}
