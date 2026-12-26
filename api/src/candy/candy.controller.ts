import { Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Post, Put } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { CategoriaConProductos, CategoriaProducto, Combo, Producto } from '@picture-house/compartido';
import { Publico } from '../auth/decoradores/publico.decorator.js';
import { Roles } from '../auth/decoradores/roles.decorator.js';
import { UsuarioActual } from '../auth/decoradores/usuario-actual.decorator.js';
import type { UsuarioSesion } from '../auth/usuario-sesion.js';
import { CategoriasService } from './categorias.service.js';
import { CombosService } from './combos.service.js';
import { CategoriaDto } from './dto/categoria.dto.js';
import { ComboDto } from './dto/combo.dto.js';
import { OrdenDto } from './dto/orden.dto.js';
import { ProductoDto } from './dto/producto.dto.js';
import { ProductosService } from './productos.service.js';

@ApiTags('candy')
@Publico()
@Controller()
export class CandyController {
  constructor(
    private readonly categorias: CategoriasService,
    private readonly servicioCombos: CombosService,
  ) {}

  @Get('candy')
  @ApiOperation({ summary: 'Productos a la venta, agrupados por categoría' })
  catalogo(): Promise<CategoriaConProductos[]> {
    return this.categorias.catalogoActivo();
  }

  @Get('combos')
  @ApiOperation({ summary: 'Combos a la venta: activos y con todos sus productos disponibles' })
  combos(): Promise<Combo[]> {
    return this.servicioCombos.disponibles();
  }
}

@ApiTags('admin · categorías del candy')
@ApiBearerAuth()
@Roles('admin')
@Controller('admin/categorias')
export class AdminCategoriasController {
  constructor(private readonly categorias: CategoriasService) {}

  @Get()
  @ApiOperation({ summary: 'Todas las categorías, también las inactivas' })
  todas(): Promise<CategoriaProducto[]> {
    return this.categorias.todas();
  }

  @Post()
  @ApiOperation({ summary: 'Crear una categoría. Queda al final de la lista' })
  crear(@Body() dto: CategoriaDto, @UsuarioActual() actor: UsuarioSesion): Promise<CategoriaProducto> {
    return this.categorias.crear(dto, actor);
  }

  // Va antes de :id: si no, Nest tomaría "orden" como un id
  @Put('orden')
  @HttpCode(204)
  @ApiOperation({ summary: 'Ordenar las categorías: la lista completa de ids, en el orden nuevo' })
  ordenar(@Body() { ids }: OrdenDto, @UsuarioActual() actor: UsuarioSesion): Promise<void> {
    return this.categorias.ordenar(ids, actor);
  }

  @Put(':id')
  @ApiOperation({ summary: 'Modificar una categoría, o activarla y desactivarla' })
  modificar(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CategoriaDto,
    @UsuarioActual() actor: UsuarioSesion,
  ): Promise<CategoriaProducto> {
    return this.categorias.modificar(id, dto, actor);
  }

  @Delete(':id')
  @HttpCode(204)
  @ApiOperation({ summary: 'Eliminar una categoría sin productos' })
  eliminar(@Param('id', ParseUUIDPipe) id: string, @UsuarioActual() actor: UsuarioSesion): Promise<void> {
    return this.categorias.eliminar(id, actor);
  }
}

@ApiTags('admin · productos')
@ApiBearerAuth()
@Roles('admin')
@Controller('admin/productos')
export class AdminProductosController {
  constructor(private readonly productos: ProductosService) {}

  @Get()
  @ApiOperation({ summary: 'Todos los productos, también los inactivos' })
  todos(): Promise<Producto[]> {
    return this.productos.todos();
  }

  @Post()
  @ApiOperation({ summary: 'Crear un producto. Queda al final de la lista' })
  crear(@Body() dto: ProductoDto, @UsuarioActual() actor: UsuarioSesion): Promise<Producto> {
    return this.productos.crear(dto, actor);
  }

  // Va antes de :id: si no, Nest tomaría "orden" como un id
  @Put('orden')
  @HttpCode(204)
  @ApiOperation({
    summary: 'Ordenar los productos de una categoría: la lista completa de ids, en el orden nuevo',
  })
  ordenar(@Body() { ids }: OrdenDto, @UsuarioActual() actor: UsuarioSesion): Promise<void> {
    return this.productos.ordenar(ids, actor);
  }

  @Put(':id')
  @ApiOperation({ summary: 'Modificar un producto, o activarlo y desactivarlo' })
  modificar(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ProductoDto,
    @UsuarioActual() actor: UsuarioSesion,
  ): Promise<Producto> {
    return this.productos.modificar(id, dto, actor);
  }

  @Delete(':id')
  @HttpCode(204)
  @ApiOperation({ summary: 'Eliminar un producto que no esté en un combo' })
  eliminar(@Param('id', ParseUUIDPipe) id: string, @UsuarioActual() actor: UsuarioSesion): Promise<void> {
    return this.productos.eliminar(id, actor);
  }
}

@ApiTags('admin · combos')
@ApiBearerAuth()
@Roles('admin')
@Controller('admin/combos')
export class AdminCombosController {
  constructor(private readonly combos: CombosService) {}

  @Get()
  @ApiOperation({ summary: 'Todos los combos, también los inactivos' })
  todos(): Promise<Combo[]> {
    return this.combos.todos();
  }

  @Post()
  @ApiOperation({ summary: 'Crear un combo. Queda al final de la lista' })
  crear(@Body() dto: ComboDto, @UsuarioActual() actor: UsuarioSesion): Promise<Combo> {
    return this.combos.crear(dto, actor);
  }

  // Va antes de :id: si no, Nest tomaría "orden" como un id
  @Put('orden')
  @HttpCode(204)
  @ApiOperation({ summary: 'Ordenar los combos: la lista completa de ids, en el orden nuevo' })
  ordenar(@Body() { ids }: OrdenDto, @UsuarioActual() actor: UsuarioSesion): Promise<void> {
    return this.combos.ordenar(ids, actor);
  }

  @Put(':id')
  @ApiOperation({ summary: 'Modificar un combo, o activarlo y desactivarlo' })
  modificar(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ComboDto,
    @UsuarioActual() actor: UsuarioSesion,
  ): Promise<Combo> {
    return this.combos.modificar(id, dto, actor);
  }

  @Delete(':id')
  @HttpCode(204)
  @ApiOperation({ summary: 'Eliminar un combo' })
  eliminar(@Param('id', ParseUUIDPipe) id: string, @UsuarioActual() actor: UsuarioSesion): Promise<void> {
    return this.combos.eliminar(id, actor);
  }
}
