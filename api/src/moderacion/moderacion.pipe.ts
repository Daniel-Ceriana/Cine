import { BadRequestException, Injectable, PipeTransform } from '@nestjs/common';
import { ModeracionService } from './moderacion.service.js';
import { camposModerados, TEXTO_RECHAZADO } from './textos.decorators.js';

// Un pipe recibe lo que mandó el usuario antes que el controlador. Este es global y va después del ValidationPipe (configurar-app.ts):
// acá los datos ya están completos y con el formato correcto. Al estar antes del controlador, también está antes de cualquier
// transacción: nunca se deja una fila bloqueada esperando a OpenAI.
@Injectable()
export class ModeracionPipe implements PipeTransform {
  constructor(private readonly moderacion: ModeracionService) {}

  async transform(valor: unknown): Promise<unknown> {
    if (typeof valor !== 'object' || valor === null) return valor;

    const datos = valor as Record<string, unknown>;
    const campos = camposModerados(valor).filter((c) => typeof datos[c] === 'string' && datos[c] !== '');
    if (campos.length === 0) return valor; // casi todos los pedidos

    const rechazados = await this.moderacion.rechazados(campos.map((c) => datos[c] as string));
    const malo = rechazados.indexOf(true);
    if (malo >= 0) throw new BadRequestException({ mensaje: TEXTO_RECHAZADO, campo: campos[malo] });
    return valor;
  }
}
