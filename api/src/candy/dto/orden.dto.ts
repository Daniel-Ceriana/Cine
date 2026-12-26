import { ArrayMaxSize, ArrayNotEmpty, ArrayUnique, IsArray, IsUUID } from 'class-validator';

// La lista completa de ids, en el orden en que tienen que quedar
export class OrdenDto {
  @IsUUID(undefined, { each: true, message: 'Algún elemento de la lista no es válido' })
  @ArrayMaxSize(500, { message: 'La lista es demasiado larga' })
  @ArrayUnique({ message: 'Hay elementos repetidos en la lista' })
  @ArrayNotEmpty({ message: 'No hay nada para ordenar' })
  @IsArray({ message: 'Falta la lista en su orden nuevo' })
  ids!: string[];
}
