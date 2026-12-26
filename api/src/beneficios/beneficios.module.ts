import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CreditoMovimiento, PuntosMovimiento } from '../compras/movimientos.entity.js';
import { LogModule } from '../log/log.module.js';
import {
  AdminBeneficiosController,
  AdminCuponesController,
  BeneficiosController,
  MisBeneficiosController,
} from './beneficios.controller.js';
import { BeneficiosService } from './beneficios.service.js';
import { CuponEntidad } from './cupon.entity.js';
import { CuponesService } from './cupones.service.js';
import { Promocion2x1Entidad } from './promocion-2x1.entity.js';
import { RecompensaEntidad } from './recompensa.entity.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([CuponEntidad, RecompensaEntidad, Promocion2x1Entidad, PuntosMovimiento, CreditoMovimiento]),
    LogModule,
  ],
  controllers: [BeneficiosController, MisBeneficiosController, AdminCuponesController, AdminBeneficiosController],
  providers: [BeneficiosService, CuponesService],
  exports: [CuponesService], // la compra pregunta qué cupón le corresponde a la cuenta
})
export class BeneficiosModule {}
