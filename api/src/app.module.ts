import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { opcionesBaseDeDatos } from './base-de-datos/opciones.js';
import { validarVariables, VariablesEntorno } from './configuracion/variables-entorno.js';
import { LogModule } from './log/log.module.js';
import { SaludModule } from './salud/salud.module.js';

// Módulo raíz: Nest arranca desde acá y arma el árbol con todos los módulos que importa.
@Module({
  imports: [
    // Lee api/.env y lo valida con validarVariables. isGlobal: ConfigService se puede inyectar en cualquier módulo
    // sin volver a importar ConfigModule.
    ConfigModule.forRoot({ isGlobal: true, validate: validarVariables }),

    // Conexión a Postgres. "Async" porque necesita la configuración ya leída: useFactory recibe el ConfigService
    // (inject) y devuelve las opciones de TypeORM.
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<VariablesEntorno, true>) =>
        opcionesBaseDeDatos(config.get('DATABASE_URL', { infer: true })),
    }),

    LogModule,
    SaludModule,
  ],
})
export class AppModule {}
