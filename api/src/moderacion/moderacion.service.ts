import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { VariablesEntorno } from '../configuracion/variables-entorno.js';

const DIRECCION = 'https://api.openai.com/v1/moderations';
const MODELO = 'omni-moderation-latest';
const ESPERA_MS = 2000;

type Puntajes = Record<string, number>; // de 0 a 1 por categoría

// Desde qué puntaje se rechaza. OpenAI también dice sí o no (`flagged`), pero es demasiado estricto para un cine: marcó "Malísima, un
// bodrio" (acoso 0,40) y las sinopsis de Terminator 2 y de otras dos del catálogo (violencia). Por eso la violencia y las
// autolesiones no están: son argumentos de películas. Una amenaza a alguien sí se frena, y cae en harassment/threatening.
const UMBRALES: Puntajes = {
  harassment: 0.6,
  'harassment/threatening': 0.6,
  hate: 0.6,
  'hate/threatening': 0.6,
  sexual: 0.6,
  'sexual/minors': 0.3,
  'self-harm/intent': 0.6, // incitar a alguien o decir que lo va a hacer
  'self-harm/instructions': 0.6,
};

export const seRechaza = (puntajes: Puntajes): boolean =>
  Object.entries(UMBRALES).some(([categoria, minimo]) => (puntajes[categoria] ?? 0) >= minimo);

// Lo ÚNICO del proyecto que sabe que los textos los revisa OpenAI. Las pruebas lo reemplazan por uno falso.
@Injectable()
export class ModeracionService {
  private readonly logger = new Logger('Moderacion');
  private readonly clave: string | undefined;

  constructor(config: ConfigService<VariablesEntorno, true>) {
    this.clave = config.get('OPENAI_API_KEY', { infer: true });
    if (!this.clave) this.logger.warn('Sin OPENAI_API_KEY: los textos se revisan solo con la lista de palabras');
  }

  // Un sí o un no por cada texto. Si OpenAI tarda o falla, pasan todos: ya pasaron por la lista, y es peor que nadie pueda escribir
  // una reseña porque se cayó un servicio de afuera. Queda anotado en el registro del servidor, sin el texto.
  async rechazados(textos: string[]): Promise<boolean[]> {
    if (!this.clave || textos.length === 0) return textos.map(() => false);
    try {
      const respuesta = await fetch(DIRECCION, {
        method: 'POST',
        headers: { Authorization: `Bearer ${this.clave}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ model: MODELO, input: textos }),
        signal: AbortSignal.timeout(ESPERA_MS), // corta el pedido si tarda más
      });
      if (!respuesta.ok) throw new Error(`OpenAI respondió ${respuesta.status}`);
      const { results } = (await respuesta.json()) as { results: { category_scores: Puntajes }[] };
      return textos.map((_, i) => seRechaza(results[i].category_scores));
    } catch (e) {
      this.logger.warn(`Se guardó un texto sin que lo revise OpenAI: ${(e as Error).message}`);
      return textos.map(() => false);
    }
  }
}
