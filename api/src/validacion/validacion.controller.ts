import { Controller, Get, HttpCode, Param, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { CodigoEjemplo, ResultadoCodigo } from '@picture-house/compartido';
import { Roles } from '../auth/decoradores/roles.decorator.js';
import { UsuarioActual } from '../auth/decoradores/usuario-actual.decorator.js';
import type { UsuarioSesion } from '../auth/usuario-sesion.js';
import { SinCambios } from '../demo/sin-cambios.decorator.js';
import { CodigoEjemploService } from './codigo-ejemplo.service.js';
import { ValidacionService } from './validacion.service.js';

// Un controlador por sector, porque cada uno es de otro rol: quien atiende el candy no puede validar entradas, ni al revés
@ApiTags('validación')
@ApiBearerAuth()
@Roles('admin', 'empleado_entradas')
@Controller('validacion/entrada')
export class ValidarEntradaController {
  constructor(
    private readonly validacion: ValidacionService,
    private readonly ejemplos: CodigoEjemploService,
  ) {}

  @Get(':codigo')
  @ApiOperation({ summary: 'Qué entrada es y si se puede validar ahora' })
  consultar(@Param('codigo') codigo: string): Promise<ResultadoCodigo> {
    return this.validacion.consultar(codigo, 'entrada');
  }

  // Va antes que ':codigo': Nest prueba las rutas en el orden en que están escritas. Es POST porque puede crear una compra, y
  // @SinCambios porque mirar la pantalla no cuenta como haber cambiado la demo.
  @Post('ejemplo')
  @HttpCode(200)
  @SinCambios()
  @ApiOperation({ summary: 'Un código para probar esta pantalla (solo en la demo)' })
  ejemplo(): Promise<CodigoEjemplo> {
    return this.ejemplos.obtener('entrada');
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
  constructor(
    private readonly validacion: ValidacionService,
    private readonly ejemplos: CodigoEjemploService,
  ) {}

  @Get(':codigo')
  @ApiOperation({ summary: 'Qué hay que entregar y si se puede entregar ahora' })
  consultar(@Param('codigo') codigo: string): Promise<ResultadoCodigo> {
    return this.validacion.consultar(codigo, 'candy');
  }

  @Post('ejemplo')
  @HttpCode(200)
  @SinCambios()
  @ApiOperation({ summary: 'Un código para probar esta pantalla (solo en la demo)' })
  ejemplo(): Promise<CodigoEjemplo> {
    return this.ejemplos.obtener('candy');
  }

  @Post(':codigo')
  @HttpCode(200)
  @ApiOperation({ summary: 'Registrar la entrega del candy (una sola vez)' })
  validar(@Param('codigo') codigo: string, @UsuarioActual() actor: UsuarioSesion): Promise<ResultadoCodigo> {
    return this.validacion.validar(codigo, 'candy', actor);
  }
}
