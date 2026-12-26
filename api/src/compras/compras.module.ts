import { Module } from '@nestjs/common';
import { BeneficiosModule } from '../beneficios/beneficios.module.js';
import { LogModule } from '../log/log.module.js';
import { CalculoService } from './calculo.service.js';
import { CancelacionesService } from './cancelaciones.service.js';
import { EntradasController, MapaController, MisComprasController, ReservasController } from './compras.controller.js';
import { ComprasService } from './compras.service.js';
import { MapaService } from './mapa.service.js';
import { PagosService } from './pagos.service.js';
import { ReservasService } from './reservas.service.js';

@Module({
  imports: [BeneficiosModule, LogModule],
  controllers: [MapaController, ReservasController, EntradasController, MisComprasController],
  providers: [CalculoService, MapaService, ReservasService, PagosService, ComprasService, CancelacionesService],
  exports: [CancelacionesService], // la usan funciones y películas
})
export class ComprasModule {}
