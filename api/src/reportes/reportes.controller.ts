import { Controller, Get, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { FilaOcupacion, FilaReporte, Rankings } from '@picture-house/compartido';
import { Roles } from '../auth/decoradores/roles.decorator.js';
import { PeriodoDto } from '../comun/dto/periodo.dto.js';
import { ReportesService } from './reportes.service.js';

@ApiTags('admin · reportes')
@ApiBearerAuth()
@Roles('admin')
@Controller('admin/reportes')
export class ReportesController {
  constructor(private readonly reportes: ReportesService) {}

  @Get('facturacion')
  @ApiOperation({ summary: 'Facturación por día: solo los días con ventas o cancelaciones' })
  async facturacion(@Query() periodo: PeriodoDto): Promise<FilaReporte[]> {
    return this.reportes.facturacion(periodo);
  }

  @Get('rankings')
  @ApiOperation({ summary: 'Las películas, los productos y los combos más vendidos' })
  rankings(@Query() periodo: PeriodoDto): Promise<Rankings> {
    return this.reportes.rankings(periodo);
  }

  @Get('ocupacion')
  @ApiOperation({ summary: 'Cuánto se llenaron las salas, por día de la semana y hora' })
  ocupacion(@Query() periodo: PeriodoDto): Promise<FilaOcupacion[]> {
    return this.reportes.ocupacion(periodo);
  }
}
