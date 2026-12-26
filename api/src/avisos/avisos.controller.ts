import { Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Post, Put } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Notificacion } from '@picture-house/compartido';
import { UsuarioActual } from '../auth/decoradores/usuario-actual.decorator.js';
import type { UsuarioSesion } from '../auth/usuario-sesion.js';
import { AlertasService } from './alertas.service.js';
import { NotificacionesService } from './notificaciones.service.js';
import { SinCambios } from '../demo/sin-cambios.decorator.js';

@ApiTags('mis avisos')
@ApiBearerAuth()
@Controller('usuarios/yo')
export class AvisosController {
  constructor(
    private readonly alertas: AlertasService,
    private readonly notificaciones: NotificacionesService,
  ) {}

  @Get('notificaciones')
  @ApiOperation({ summary: 'Mis notificaciones, de la más nueva a la más vieja' })
  mias(@UsuarioActual() { id }: UsuarioSesion): Promise<Notificacion[]> {
    return this.notificaciones.mias(id);
  }

  @Put('notificaciones/leidas')
  @HttpCode(204)
  @ApiOperation({ summary: 'Marcar todas como leídas' })
  marcarTodasLeidas(@UsuarioActual() { id }: UsuarioSesion): Promise<void> {
    return this.notificaciones.marcarTodasLeidas(id);
  }

  @Put('notificaciones/:id/leida')
  @HttpCode(204)
  @ApiOperation({ summary: 'Marcar una como leída' })
  marcarLeida(@Param('id', ParseUUIDPipe) id: string, @UsuarioActual() usuario: UsuarioSesion): Promise<void> {
    return this.notificaciones.marcarLeida(id, usuario.id);
  }

  @Get('alertas')
  @ApiOperation({ summary: 'Los ids de las películas de las que espero el aviso' })
  pendientes(@UsuarioActual() { id }: UsuarioSesion): Promise<string[]> {
    return this.alertas.pendientes(id);
  }

  @Post('alertas/revisar')
  @SinCambios()
  @HttpCode(204)
  @ApiOperation({ summary: 'Generar los avisos de las películas cuya venta ya abrió' })
  revisar(@UsuarioActual() { id }: UsuarioSesion): Promise<void> {
    return this.alertas.revisar(id);
  }

  @Put('alertas/:peliculaId')
  @HttpCode(204)
  @ApiOperation({ summary: 'Avisarme cuando abra la venta de una película' })
  activar(@Param('peliculaId', ParseUUIDPipe) pelicula: string, @UsuarioActual() { id }: UsuarioSesion): Promise<void> {
    return this.alertas.activar(pelicula, id);
  }

  @Delete('alertas/:peliculaId')
  @HttpCode(204)
  @ApiOperation({ summary: 'Ya no quiero el aviso' })
  quitar(@Param('peliculaId', ParseUUIDPipe) pelicula: string, @UsuarioActual() { id }: UsuarioSesion): Promise<void> {
    return this.alertas.quitar(pelicula, id);
  }
}
