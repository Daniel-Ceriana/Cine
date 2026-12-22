import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { LogActividad } from './log-actividad.entity.js';
import { LogService } from './log.service.js';

// Un módulo agrupa lo que pertenece a un mismo tema y decide qué se ve desde afuera:
//  * imports: TypeOrmModule.forFeature habilita el repositorio de LogActividad dentro de este módulo.
//  * providers: las clases que Nest crea e inyecta (LogService).
//  * exports: lo que pueden usar los módulos que importen LogModule (películas, salas, etc. en P5c).
// Todavía no tiene controlador: la pantalla que lee el log llega en P5f.
@Module({
  imports: [TypeOrmModule.forFeature([LogActividad])],
  providers: [LogService],
  exports: [LogService],
})
export class LogModule {}
