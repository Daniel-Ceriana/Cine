import { Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Post, Put } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Sala, SalaConFunciones } from '@picture-house/compartido';
import { Publico } from '../auth/decoradores/publico.decorator.js';
import { Roles } from '../auth/decoradores/roles.decorator.js';
import { UsuarioActual } from '../auth/decoradores/usuario-actual.decorator.js';
import type { UsuarioSesion } from '../auth/usuario-sesion.js';
import { SalaDto } from './dto/sala.dto.js';
import { SalasService } from './salas.service.js';

@ApiTags('salas')
@Publico()
@Controller('salas')
export class SalasController {
  constructor(private readonly salas: SalasService) {}

  @Get()
  @ApiOperation({ summary: 'Salas activas' })
  activas(): Promise<Sala[]> {
    return this.salas.activas();
  }
}

@ApiTags('admin · salas')
@ApiBearerAuth()
@Roles('admin')
@Controller('admin/salas')
export class AdminSalasController {
  constructor(private readonly salas: SalasService) {}

  @Get()
  @ApiOperation({ summary: 'Todas las salas, con cuántas funciones tienen' })
  todas(): Promise<SalaConFunciones[]> {
    return this.salas.conFunciones();
  }

  @Post()
  @ApiOperation({ summary: 'Crear una sala' })
  crear(@Body() dto: SalaDto, @UsuarioActual() actor: UsuarioSesion): Promise<Sala> {
    return this.salas.crear(dto, actor);
  }

  @Put(':id')
  @ApiOperation({ summary: 'Modificar una sala, o activarla y desactivarla' })
  modificar(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: SalaDto,
    @UsuarioActual() actor: UsuarioSesion,
  ): Promise<Sala> {
    return this.salas.modificar(id, dto, actor);
  }

  @Delete(':id')
  @HttpCode(204) // 204 = salió bien y no hay nada que devolver
  @ApiOperation({ summary: 'Eliminar una sala que nunca tuvo funciones' })
  eliminar(@Param('id', ParseUUIDPipe) id: string, @UsuarioActual() actor: UsuarioSesion): Promise<void> {
    return this.salas.eliminar(id, actor);
  }
}
