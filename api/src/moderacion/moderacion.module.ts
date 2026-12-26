import { Module } from '@nestjs/common';
import { ModeracionPipe } from './moderacion.pipe.js';
import { ModeracionService } from './moderacion.service.js';

// El pipe se instala para toda la API en configurar-app.ts. Cada DTO decide qué campos se revisan con @Moderado() o @SinInsultos().
@Module({ providers: [ModeracionService, ModeracionPipe] })
export class ModeracionModule {}
