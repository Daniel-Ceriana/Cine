import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { CuentaPersonal, PerfilPropio } from '@picture-house/compartido';
import { Roles } from '../auth/decoradores/roles.decorator.js';
import { UsuarioActual } from '../auth/decoradores/usuario-actual.decorator.js';
import type { UsuarioSesion } from '../auth/usuario-sesion.js';
import { BuscarCuentaDto } from './dto/buscar-cuenta.dto.js';
import { CambiarRolDto } from './dto/cambiar-rol.dto.js';
import { UsuariosService } from './usuarios.service.js';

@ApiTags('usuarios')
@ApiBearerAuth() // en Swagger: candado y botón "Authorize" para pegar el token
@Controller('usuarios')
export class UsuariosController {
  constructor(private readonly usuarios: UsuariosService) {}

  // El id sale de la sesión y no de la dirección: no hay forma de pedir el perfil de otro
  @Get('yo')
  @ApiOperation({ summary: 'Mi perfil, con puntos y crédito' })
  yo(@UsuarioActual() usuario: UsuarioSesion): Promise<PerfilPropio> {
    return this.usuarios.perfil(usuario.id);
  }

  @Get('personal')
  @Roles('admin')
  @ApiOperation({ summary: 'Cuentas del personal' })
  personal(@UsuarioActual() actor: UsuarioSesion): Promise<CuentaPersonal[]> {
    return this.usuarios.personal(actor);
  }

  @Get('buscar')
  @Roles('admin')
  @ApiOperation({ summary: 'Buscar una cuenta por su email exacto' })
  buscar(@Query() { email }: BuscarCuentaDto, @UsuarioActual() actor: UsuarioSesion): Promise<CuentaPersonal> {
    return this.usuarios.buscarPorEmail(email, actor);
  }

  @Patch(':id/rol')
  @Roles('admin')
  @ApiOperation({ summary: 'Dar, cambiar o quitar un rol (queda en el log de actividad)' })
  cambiarRol(
    @Param('id', ParseUUIDPipe) id: string, // si no es un uuid responde 400 sin llegar a la base
    @Body() { rol }: CambiarRolDto,
    @UsuarioActual() actor: UsuarioSesion,
  ): Promise<CuentaPersonal> {
    return this.usuarios.cambiarRol(id, rol, actor);
  }
}
