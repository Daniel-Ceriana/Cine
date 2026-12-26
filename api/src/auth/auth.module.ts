import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { ThrottlerModule } from '@nestjs/throttler';
import { TypeOrmModule } from '@nestjs/typeorm';
import type { VariablesEntorno } from '../configuracion/variables-entorno.js';
import { Usuario } from '../usuarios/usuario.entity.js';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import { ContrasenasService } from './contrasenas.service.js';
import { CuentasInicialesService } from './cuentas-iniciales.service.js';
import { LimiteGeneralGuard } from './guards/limite-general.guard.js';
import { RolesGuard } from './guards/roles.guard.js';
import { SesionGuard } from './guards/sesion.guard.js';
import { ipDelPedido } from './ip-del-pedido.js';
import { Sesion } from './sesion.entity.js';
import { DURACION_TOKEN_CORTO_S, SesionesService } from './sesiones.service.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([Usuario, Sesion]),
    JwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<VariablesEntorno, true>) => ({
        secret: config.get('JWT_SECRET', { infer: true }),
        signOptions: { algorithm: 'HS256', expiresIn: DURACION_TOKEN_CORTO_S },
        // Se acepta SOLO este algoritmo: el token dice con cuál fue firmado y no hay que creerle
        verifyOptions: { algorithms: ['HS256'] },
      }),
    }),
    // Límite de intentos en las rutas que llevan ThrottlerGuard, y contador del límite general (LimiteGeneralGuard). La cuenta se lleva en memoria: alcanza porque hay un solo servidor (se reinicia con él).
    ThrottlerModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<VariablesEntorno, true>) => ({
        throttlers: [{ ttl: 60_000, limit: 30 }],
        getTracker: (pedido) => ipDelPedido(pedido, config.get('ENTORNO', { infer: true })),
      }),
    }),
  ],
  controllers: [AuthController],
  providers: [
    AuthService,
    SesionesService,
    ContrasenasService,
    CuentasInicialesService,
    // APP_GUARD: guards para TODAS las rutas de la API. Corren en este orden.
    { provide: APP_GUARD, useClass: LimiteGeneralGuard },
    { provide: APP_GUARD, useClass: SesionGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
  ],
  exports: [CuentasInicialesService],
})
export class AuthModule {}
