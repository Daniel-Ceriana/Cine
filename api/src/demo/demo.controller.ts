import { Controller, Get, HttpCode, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { EstadoDemo } from '@picture-house/compartido';
import { Publico } from '../auth/decoradores/publico.decorator.js';
import { Roles } from '../auth/decoradores/roles.decorator.js';
import { PropietarioGuard } from '../auth/guards/propietario.guard.js';
import { DemoService } from './demo.service.js';
import { SinCambios } from './sin-cambios.decorator.js';

@ApiTags('demo')
@Controller()
export class DemoController {
  constructor(private readonly demo: DemoService) {}

  @Get('demo')
  @Publico()
  @ApiOperation({ summary: 'Si es la demo pública y cuándo vuelve a su versión original' })
  ver(): EstadoDemo {
    return this.demo.verEstado();
  }

  @Post('admin/demo/reiniciar')
  @Roles('admin')
  @UseGuards(PropietarioGuard)
  @SinCambios()
  @HttpCode(200)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Volver la demo a su versión original ahora (solo el propietario)' })
  reiniciar(): Promise<EstadoDemo> {
    return this.demo.reiniciarAhora();
  }
}
