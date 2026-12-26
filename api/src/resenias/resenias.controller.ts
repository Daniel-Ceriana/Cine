import { Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Put } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { MiPelicula, PuntuacionPelicula, ReseniasDePelicula } from '@picture-house/compartido';
import { Publico } from '../auth/decoradores/publico.decorator.js';
import { SesionOpcional, UsuarioOpcional } from '../auth/decoradores/sesion-opcional.decorator.js';
import { UsuarioActual } from '../auth/decoradores/usuario-actual.decorator.js';
import type { UsuarioSesion } from '../auth/usuario-sesion.js';
import { ReseniaDto } from './dto/resenia.dto.js';
import { ReseniasService } from './resenias.service.js';

@ApiTags('reseñas')
@Controller()
export class ReseniasController {
  constructor(private readonly resenias: ReseniasService) {}

  @Get('puntuaciones')
  @Publico()
  @ApiOperation({ summary: 'El promedio de cada película que tiene reseñas' })
  puntuaciones(): Promise<PuntuacionPelicula[]> {
    return this.resenias.puntuaciones();
  }

  // Se ven sin cuenta; con sesión, además dice cuál es la mía y si puedo reseñar
  @Get('peliculas/:id/resenias')
  @SesionOpcional()
  @ApiOperation({ summary: 'Las reseñas de una película' })
  dePelicula(
    @Param('id', ParseUUIDPipe) id: string,
    @UsuarioOpcional() usuario: UsuarioSesion | null,
  ): Promise<ReseniasDePelicula> {
    return this.resenias.dePelicula(id, usuario?.id ?? null);
  }

  // "mi-resenia" y no un id: cada cuenta tiene una sola por película, y no hay forma de nombrar la de otra persona
  @Put('peliculas/:id/mi-resenia')
  @HttpCode(204)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Publicar mi reseña, o modificar la que ya tenía' })
  guardar(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ReseniaDto,
    @UsuarioActual() usuario: UsuarioSesion,
  ): Promise<void> {
    return this.resenias.guardar(id, dto, usuario.id);
  }

  @Delete('peliculas/:id/mi-resenia')
  @HttpCode(204)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Eliminar mi reseña' })
  eliminar(@Param('id', ParseUUIDPipe) id: string, @UsuarioActual() usuario: UsuarioSesion): Promise<void> {
    return this.resenias.eliminar(id, usuario.id);
  }

  @Get('usuarios/yo/peliculas')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Las películas que vi, con mi reseña si hice una' })
  misPeliculas(@UsuarioActual() usuario: UsuarioSesion): Promise<MiPelicula[]> {
    return this.resenias.misPeliculas(usuario.id);
  }
}
