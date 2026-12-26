import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ArchivosModule } from '../archivos/archivos.module.js';
import { ComprasModule } from '../compras/compras.module.js';
import { FuncionEntidad } from '../funciones/funcion.entity.js';
import { LogModule } from '../log/log.module.js';
import { GeneroEntidad } from './genero.entity.js';
import { PeliculaEntidad } from './pelicula.entity.js';
import { AdminPeliculasController, PeliculasController } from './peliculas.controller.js';
import { PeliculasService } from './peliculas.service.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([PeliculaEntidad, GeneroEntidad, FuncionEntidad]),
    ArchivosModule,
    ComprasModule,
    LogModule,
  ],
  controllers: [PeliculasController, AdminPeliculasController],
  providers: [PeliculasService],
})
export class PeliculasModule {}
