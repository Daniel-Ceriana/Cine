import { Body, Controller, Get, Param, ParseUUIDPipe, Post, Put, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Genero, Pelicula, ResumenCancelacion } from '@picture-house/compartido';
import { Publico } from '../auth/decoradores/publico.decorator.js';
import { Roles } from '../auth/decoradores/roles.decorator.js';
import { UsuarioActual } from '../auth/decoradores/usuario-actual.decorator.js';
import type { UsuarioSesion } from '../auth/usuario-sesion.js';
import { MasVendidasDto, PostergacionDto } from './dto/consultas.dto.js';
import { PeliculaDto } from './dto/pelicula.dto.js';
import { PeliculasService } from './peliculas.service.js';

@ApiTags('películas')
@Publico()
@Controller()
export class PeliculasController {
  constructor(private readonly peliculas: PeliculasService) {}

  @Get('peliculas')
  @ApiOperation({ summary: 'Películas activas' })
  activas(): Promise<Pelicula[]> {
    return this.peliculas.listar(true);
  }

  // Va antes de :id: Nest prueba las rutas en orden, y si no tomaría "mas-vendidas" como un id
  @Get('peliculas/mas-vendidas')
  @ApiOperation({ summary: 'Las que más entradas vendieron en los últimos días' })
  masVendidas(@Query() { dias, limite }: MasVendidasDto): Promise<Pelicula[]> {
    return this.peliculas.masVendidas(dias, limite);
  }

  @Get('peliculas/:id')
  @ApiOperation({ summary: 'Una película activa' })
  una(@Param('id', ParseUUIDPipe) id: string): Promise<Pelicula> {
    return this.peliculas.una(id, true);
  }

  @Get('generos')
  @ApiOperation({ summary: 'Géneros' })
  generos(): Promise<Genero[]> {
    return this.peliculas.listarGeneros();
  }
}

@ApiTags('admin · películas')
@ApiBearerAuth()
@Roles('admin')
@Controller('admin/peliculas')
export class AdminPeliculasController {
  constructor(private readonly peliculas: PeliculasService) {}

  @Get()
  @ApiOperation({ summary: 'Todas las películas, también las inactivas' })
  todas(): Promise<Pelicula[]> {
    return this.peliculas.listar(false);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Una película, activa o no' })
  una(@Param('id', ParseUUIDPipe) id: string): Promise<Pelicula> {
    return this.peliculas.una(id, false);
  }

  @Get(':id/postergacion')
  @ApiOperation({ summary: 'Qué funciones se cancelarían si el estreno pasa a esa fecha (no cambia nada)' })
  postergacion(
    @Param('id', ParseUUIDPipe) id: string,
    @Query() { fecha }: PostergacionDto,
    @UsuarioActual() actor: UsuarioSesion,
  ): Promise<ResumenCancelacion> {
    return this.peliculas.resumenPostergacion(id, fecha, actor);
  }

  @Post()
  @ApiOperation({ summary: 'Crear una película' })
  crear(@Body() dto: PeliculaDto, @UsuarioActual() actor: UsuarioSesion): Promise<Pelicula> {
    return this.peliculas.crear(dto, actor);
  }

  // No hay DELETE: una película no se borra, se desactiva
  @Put(':id')
  @ApiOperation({ summary: 'Modificar una película. Postergar el estreno cancela las funciones que queden antes' })
  modificar(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: PeliculaDto,
    @UsuarioActual() actor: UsuarioSesion,
  ): Promise<Pelicula> {
    return this.peliculas.modificar(id, dto, actor);
  }
}
