import { applyDecorators } from '@nestjs/common';
import { ValidateBy } from 'class-validator';
import 'reflect-metadata';
import { tienePalabrasProhibidas } from './palabras-prohibidas.js';

const CLAVE_MODERADOS = Symbol('textos moderados');

export const TEXTO_RECHAZADO = 'Este texto tiene palabras o frases que no se pueden publicar. Probá escribirlo de otra forma';

// Para los nombres de personas: solo la lista de palabras. No se le mandan a OpenAI, porque son datos personales.
export const SinInsultos = () =>
  ValidateBy(
    { name: 'sinInsultos', validator: { validate: (v: unknown) => typeof v !== 'string' || !tienePalabrasProhibidas(v) } },
    { message: TEXTO_RECHAZADO },
  );

// Para lo que queda publicado (reseñas y textos del admin): la lista y, si pasa, OpenAI. El decorador solo deja anotado en la clase
// qué campos hay que revisar; el pedido a OpenAI lo hace ModeracionPipe.
export const Moderado = () =>
  applyDecorators(SinInsultos(), (clase: object, campo: string | symbol | undefined) => {
    Reflect.defineMetadata(CLAVE_MODERADOS, [...camposModerados(clase), String(campo)], clase);
  });

export function camposModerados(dto: object): string[] {
  return (Reflect.getMetadata(CLAVE_MODERADOS, dto) as string[] | undefined) ?? [];
}
