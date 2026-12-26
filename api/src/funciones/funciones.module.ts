import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CompraButaca } from '../compras/compra-butaca.entity.js';
import { ComprasModule } from '../compras/compras.module.js';
import { LogModule } from '../log/log.module.js';
import { FuncionEntidad } from './funcion.entity.js';
import { AdminFuncionesController, FuncionesController } from './funciones.controller.js';
import { FuncionesService } from './funciones.service.js';

@Module({
  imports: [TypeOrmModule.forFeature([FuncionEntidad, CompraButaca]), ComprasModule, LogModule],
  controllers: [FuncionesController, AdminFuncionesController],
  providers: [FuncionesService],
})
export class FuncionesModule {}
