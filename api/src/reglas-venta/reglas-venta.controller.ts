import { Body, Controller, Get, Put } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { ValorConfiguracion } from '@picture-house/compartido';
import { Publico } from '../auth/decoradores/publico.decorator.js';
import { Roles } from '../auth/decoradores/roles.decorator.js';
import { UsuarioActual } from '../auth/decoradores/usuario-actual.decorator.js';
import type { UsuarioSesion } from '../auth/usuario-sesion.js';
import { GuardarReglasDto } from './dto/reglas-venta.dto.js';
import { ReglasVentaService } from './reglas-venta.service.js';

@ApiTags('configuración')
@Publico()
@Controller('configuracion')
export class ReglasVentaController {
  constructor(private readonly reglas: ReglasVentaService) {}

  @Get()
  @ApiOperation({ summary: 'Reglas de la venta (recargo VIP, máximos, plazos)' })
  todas(): Promise<ValorConfiguracion[]> {
    return this.reglas.todas();
  }
}

@ApiTags('admin · configuración')
@ApiBearerAuth()
@Roles('admin')
@Controller('admin/configuracion')
export class AdminReglasVentaController {
  constructor(private readonly reglas: ReglasVentaService) {}

  @Put()
  @ApiOperation({ summary: 'Guardar una o más reglas (todas o ninguna)' })
  guardar(@Body() dto: GuardarReglasDto, @UsuarioActual() actor: UsuarioSesion): Promise<ValorConfiguracion[]> {
    return this.reglas.guardar(dto, actor);
  }
}
