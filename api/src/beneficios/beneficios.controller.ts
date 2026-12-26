import { Body, Controller, Delete, Get, HttpCode, Param, ParseIntPipe, ParseUUIDPipe, Post, Put } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type {
  Cupon,
  MiCupon,
  MovimientoCredito,
  MovimientoPuntos,
  Promocion2x1,
  Recompensa,
} from '@picture-house/compartido';
import { Publico } from '../auth/decoradores/publico.decorator.js';
import { Roles } from '../auth/decoradores/roles.decorator.js';
import { UsuarioActual } from '../auth/decoradores/usuario-actual.decorator.js';
import type { UsuarioSesion } from '../auth/usuario-sesion.js';
import { BeneficiosService } from './beneficios.service.js';
import { CuponesService } from './cupones.service.js';
import { Promocion2x1Dto, RecompensaDto } from './dto/beneficios.dto.js';
import { CuponDto } from './dto/cupon.dto.js';

@ApiTags('beneficios')
@Publico()
@Controller()
export class BeneficiosController {
  constructor(private readonly beneficios: BeneficiosService) {}

  @Get('recompensas')
  @ApiOperation({ summary: 'Qué se puede canjear con puntos y cuánto cuesta' })
  recompensas(): Promise<Recompensa[]> {
    return this.beneficios.listarRecompensas(true);
  }

  @Get('promociones-2x1')
  @ApiOperation({ summary: 'Qué días de la semana las funciones tienen 2x1 (0 = domingo)' })
  promociones2x1(): Promise<Promocion2x1[]> {
    return this.beneficios.promociones2x1();
  }
}

// Lo de la propia cuenta. El id sale de la sesión y no de la dirección: no hay forma de pedir los datos de otro
@ApiTags('mis beneficios')
@ApiBearerAuth()
@Controller('usuarios/yo')
export class MisBeneficiosController {
  constructor(
    private readonly beneficios: BeneficiosService,
    private readonly cupones: CuponesService,
  ) {}

  // Va adentro de un objeto porque Nest contesta un null suelto con el cuerpo vacío, que no es un JSON válido
  @Get('cupon')
  @ApiOperation({ summary: 'El cupón que me corresponde hoy (null si no hay ninguno)' })
  async cupon(@UsuarioActual() { id }: UsuarioSesion): Promise<MiCupon> {
    return { cupon: await this.cupones.paraCuenta(id) };
  }

  @Get('puntos')
  @ApiOperation({ summary: 'Mi historial de puntos, del más nuevo al más viejo' })
  puntos(@UsuarioActual() { id }: UsuarioSesion): Promise<MovimientoPuntos[]> {
    return this.beneficios.movimientosPuntos(id);
  }

  @Get('credito')
  @ApiOperation({ summary: 'Mi historial de crédito, del más nuevo al más viejo' })
  credito(@UsuarioActual() { id }: UsuarioSesion): Promise<MovimientoCredito[]> {
    return this.beneficios.movimientosCredito(id);
  }
}

@ApiTags('admin · cupones')
@ApiBearerAuth()
@Roles('admin')
@Controller('admin/cupones')
export class AdminCuponesController {
  constructor(private readonly cupones: CuponesService) {}

  @Get()
  @ApiOperation({ summary: 'Todos los cupones' })
  todos(): Promise<Cupon[]> {
    return this.cupones.todos();
  }

  @Post()
  @ApiOperation({ summary: 'Crear un cupón por rango de edad' })
  crear(@Body() dto: CuponDto, @UsuarioActual() actor: UsuarioSesion): Promise<Cupon> {
    return this.cupones.crear(dto, actor);
  }

  @Put(':id')
  @ApiOperation({ summary: 'Modificar un cupón, o activarlo y desactivarlo' })
  modificar(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CuponDto,
    @UsuarioActual() actor: UsuarioSesion,
  ): Promise<Cupon> {
    return this.cupones.modificar(id, dto, actor);
  }

  @Delete(':id')
  @HttpCode(204)
  @ApiOperation({ summary: 'Eliminar un cupón por edad (el de primera compra solo se desactiva)' })
  eliminar(@Param('id', ParseUUIDPipe) id: string, @UsuarioActual() actor: UsuarioSesion): Promise<void> {
    return this.cupones.eliminar(id, actor);
  }
}

@ApiTags('admin · puntos y 2x1')
@ApiBearerAuth()
@Roles('admin')
@Controller('admin')
export class AdminBeneficiosController {
  constructor(private readonly beneficios: BeneficiosService) {}

  @Get('recompensas')
  @ApiOperation({ summary: 'Los canjes de puntos, activos o no' })
  recompensas(): Promise<Recompensa[]> {
    return this.beneficios.listarRecompensas(false);
  }

  @Put('recompensas/:id')
  @ApiOperation({ summary: 'Cambiar cuántos puntos cuesta un canje, o activarlo y desactivarlo' })
  modificarRecompensa(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: RecompensaDto,
    @UsuarioActual() actor: UsuarioSesion,
  ): Promise<Recompensa> {
    return this.beneficios.modificarRecompensa(id, dto, actor);
  }

  @Put('promociones-2x1/:dia')
  @ApiOperation({
    summary: 'Prender o apagar el 2x1 de un día de la semana (0 = domingo ... 6 = sábado)',
  })
  cambiarPromocion2x1(
    @Param('dia', ParseIntPipe) dia: number,
    @Body() dto: Promocion2x1Dto,
    @UsuarioActual() actor: UsuarioSesion,
  ): Promise<Promocion2x1> {
    return this.beneficios.cambiarPromocion2x1(dia, dto, actor);
  }
}
