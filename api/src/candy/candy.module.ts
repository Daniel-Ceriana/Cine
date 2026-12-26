import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ArchivosModule } from '../archivos/archivos.module.js';
import { LogModule } from '../log/log.module.js';
import {
  AdminCategoriasController,
  AdminCombosController,
  AdminProductosController,
  CandyController,
} from './candy.controller.js';
import { CategoriaEntidad } from './categoria.entity.js';
import { CategoriasService } from './categorias.service.js';
import { ComboEntidad } from './combo.entity.js';
import { CombosService } from './combos.service.js';
import { ProductoEntidad } from './producto.entity.js';
import { ProductosService } from './productos.service.js';

@Module({
  imports: [TypeOrmModule.forFeature([CategoriaEntidad, ProductoEntidad, ComboEntidad]), ArchivosModule, LogModule],
  controllers: [CandyController, AdminCategoriasController, AdminProductosController, AdminCombosController],
  providers: [CategoriasService, ProductosService, CombosService],
})
export class CandyModule {}
