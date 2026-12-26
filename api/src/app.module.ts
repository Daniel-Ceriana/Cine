import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from './auth/auth.module.js';
import { AvisosModule } from './avisos/avisos.module.js';
import { BeneficiosModule } from './beneficios/beneficios.module.js';
import { opcionesBaseDeDatos } from './base-de-datos/opciones.js';
import { CandyModule } from './candy/candy.module.js';
import { validarVariables, VariablesEntorno } from './configuracion/variables-entorno.js';
import { ComprasModule } from './compras/compras.module.js';
import { DemoModule } from './demo/demo.module.js';
import { FuncionesModule } from './funciones/funciones.module.js';
import { LogModule } from './log/log.module.js';
import { ModeracionModule } from './moderacion/moderacion.module.js';
import { PeliculasModule } from './peliculas/peliculas.module.js';
import { ReglasVentaModule } from './reglas-venta/reglas-venta.module.js';
import { ReportesModule } from './reportes/reportes.module.js';
import { ReseniasModule } from './resenias/resenias.module.js';
import { SalasModule } from './salas/salas.module.js';
import { SaludModule } from './salud/salud.module.js';
import { UsuariosModule } from './usuarios/usuarios.module.js';
import { ValidacionModule } from './validacion/validacion.module.js';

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

    AuthModule, // además de las rutas de sesión, instala los guards para toda la API
    UsuariosModule,
    PeliculasModule, // trae también ArchivosModule (la galería)
    SalasModule,
    FuncionesModule,
    ReglasVentaModule,
    CandyModule,
    BeneficiosModule,
    ComprasModule,
    ValidacionModule,
    ReseniasModule,
    AvisosModule,
    ReportesModule,
    LogModule,
    ModeracionModule,
    DemoModule,
    SaludModule,
  ],
})
export class AppModule {}
