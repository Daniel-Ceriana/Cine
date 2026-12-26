import { Controller, Get, HttpCode, Param, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { ResultadoCodigo } from '@picture-house/compartido';
import { Roles } from '../auth/decoradores/roles.decorator.js';
import { UsuarioActual } from '../auth/decoradores/usuario-actual.decorator.js';
import type { UsuarioSesion } from '../auth/usuario-sesion.js';
import { ValidacionService } from './validacion.service.js';

// Un controlador por sector, porque cada uno es de otro rol: quien atiende el candy no puede validar entradas, ni al revés
@ApiTags('validación')
@ApiBearerAuth()
@Roles('admin', 'empleado_entradas')
@Controller('validacion/entrada')
export class ValidarEntradaController {
  constructor(private readonly validacion: ValidacionService) {}

  @Get(':codigo')
  @ApiOperation({ summary: 'Qué entrada es y si se puede validar ahora' })
  consultar(@Param('codigo') codigo: string): Promise<ResultadoCodigo> {
    return this.validacion.consultar(codigo, 'entrada');
  }

  @Post(':codigo')
  @HttpCode(200)
  @ApiOperation({ summary: 'Registrar el ingreso a la sala (una sola vez)' })
  validar(@Param('codigo') codigo: string, @UsuarioActual() actor: UsuarioSesion): Promise<ResultadoCodigo> {
    return this.validacion.validar(codigo, 'entrada', actor);
  }
}

@ApiTags('validación')
@ApiBearerAuth()
@Roles('admin', 'empleado_candy')
@Controller('validacion/candy')
export class EntregarCandyController {
  constructor(private readonly validacion: ValidacionService) {}

  @Get(':codigo')
  @ApiOperation({ summary: 'Qué hay que entregar y si se puede entregar ahora' })
  consultar(@Param('codigo') codigo: string): Promise<ResultadoCodigo> {
    return this.validacion.consultar(codigo, 'candy');
  }

  @Post(':codigo')
  @HttpCode(200)
  @ApiOperation({ summary: 'Registrar la entrega del candy (una sola vez)' })
  validar(@Param('codigo') codigo: string, @UsuarioActual() actor: UsuarioSesion): Promise<ResultadoCodigo> {
    return this.validacion.validar(codigo, 'candy', actor);
  }
}
