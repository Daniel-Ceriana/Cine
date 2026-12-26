import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Post, Put, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Funcion, OcupacionButaca, ResumenCancelacion } from '@picture-house/compartido';
import { Publico } from '../auth/decoradores/publico.decorator.js';
import { Roles } from '../auth/decoradores/roles.decorator.js';
import { UsuarioActual } from '../auth/decoradores/usuario-actual.decorator.js';
import type { UsuarioSesion } from '../auth/usuario-sesion.js';
import { CrearFuncionesDto, FiltroFuncionesDto, ModificarFuncionesDto, ResumenCancelacionDto } from './dto/funciones.dto.js';
import { FuncionesService } from './funciones.service.js';
import { SinCambios } from '../demo/sin-cambios.decorator.js';

@ApiTags('funciones')
@Publico()
@Controller('funciones')
export class FuncionesController {
  constructor(private readonly funciones: FuncionesService) {}

  @Get()
  @ApiOperation({ summary: 'Funciones por venir, de todas las películas o de una' })
  proximas(@Query() { pelicula_id }: FiltroFuncionesDto): Promise<Funcion[]> {
    return this.funciones.proximas(pelicula_id);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Una función activa' })
  una(@Param('id', ParseUUIDPipe) id: string): Promise<Funcion> {
    return this.funciones.publica(id);
  }
}

// Todo lo del admin va en su propio controlador, con @Roles en la clase: una ruta nueva nace protegida
@ApiTags('admin · funciones')
@ApiBearerAuth()
@Roles('admin')
@Controller('admin/funciones')
export class AdminFuncionesController {
  constructor(private readonly funciones: FuncionesService) {}

  @Get()
  @ApiOperation({ summary: 'Todas las funciones, también las pasadas y las canceladas' })
  todas(@Query() { pelicula_id }: FiltroFuncionesDto): Promise<Funcion[]> {
    return this.funciones.todas(pelicula_id);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Una función, esté como esté' })
  una(@Param('id', ParseUUIDPipe) id: string): Promise<Funcion> {
    return this.funciones.una(id);
  }

  @Get(':id/ocupacion')
  @ApiOperation({ summary: 'Butacas vendidas y reservadas, con los datos de cada compra' })
  ocupacion(@Param('id', ParseUUIDPipe) id: string, @UsuarioActual() actor: UsuarioSesion): Promise<OcupacionButaca[]> {
    return this.funciones.ocupacion(id, actor);
  }

  @Post()
  @ApiOperation({ summary: 'Crear una función por cada día y horario (todo o nada)' })
  async crear(@Body() dto: CrearFuncionesDto, @UsuarioActual() actor: UsuarioSesion): Promise<{ cantidad: number }> {
    return { cantidad: await this.funciones.crear(dto, actor) };
  }

  @Put(':id')
  @ApiOperation({ summary: 'Modificar una función, o esa y las siguientes de su serie' })
  async modificar(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ModificarFuncionesDto,
    @UsuarioActual() actor: UsuarioSesion,
  ): Promise<{ cantidad: number }> {
    return { cantidad: await this.funciones.modificar(id, dto, actor) };
  }

  // Es una consulta, pero va con POST porque la lista de ids puede no entrar en la dirección
  @Post('resumen-cancelacion')
  @SinCambios()
  @HttpCode(200)
  @ApiOperation({ summary: 'Qué pasaría si se cancelan estas funciones (no cambia nada)' })
  resumen(@Body() { ids }: ResumenCancelacionDto, @UsuarioActual() actor: UsuarioSesion): Promise<ResumenCancelacion> {
    return this.funciones.resumenCancelacion(ids, actor);
  }

  @Post(':id/cancelar')
  @HttpCode(200)
  @ApiOperation({ summary: 'Cancelar una función y compensar a sus compradores' })
  cancelar(@Param('id', ParseUUIDPipe) id: string, @UsuarioActual() actor: UsuarioSesion): Promise<ResumenCancelacion> {
    return this.funciones.cancelar(id, actor);
  }
}
