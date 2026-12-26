import { Controller, Get, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { RenglonLog, UsuarioLog } from '@picture-house/compartido';
import { Roles } from '../auth/decoradores/roles.decorator.js';
import { FiltrosLogDto } from './dto/filtros-log.dto.js';
import { LogService } from './log.service.js';

// Solo lectura: no hay ninguna ruta que cambie o borre un renglón
@ApiTags('admin · log')
@ApiBearerAuth()
@Roles('admin')
@Controller('admin/log')
export class LogController {
  constructor(private readonly log: LogService) {}

  @Get()
  @ApiOperation({ summary: 'La actividad del personal, de la más nueva a la más vieja' })
  buscar(@Query() filtros: FiltrosLogDto): Promise<RenglonLog[]> {
    return this.log.buscar(filtros);
  }

  @Get('usuarios')
  @ApiOperation({ summary: 'Las cuentas que tienen actividad, para el filtro' })
  usuarios(): Promise<UsuarioLog[]> {
    return this.log.usuarios();
  }
}
