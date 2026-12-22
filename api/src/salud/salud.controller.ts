import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiServiceUnavailableResponse, ApiTags } from '@nestjs/swagger';
import { DataSource } from 'typeorm';

// Un controlador recibe los pedidos HTTP: @Controller('salud') + el prefijo global 'api' = la ruta /api/salud.
// Sirve para saber si la API está viva y llega a la base: lo usa Render para chequear la publicación, y la web en
// P5b para el aviso de "Despertando el servidor".
@ApiTags('salud')
@Controller('salud')
export class SaludController {
  // DataSource es la conexión de TypeORM; Nest la inyecta porque TypeOrmModule la registró en app.module.ts
  constructor(private readonly dataSource: DataSource) {}

  @Get()
  @ApiOperation({ summary: 'Estado de la API y de la base de datos' })
  @ApiOkResponse({ description: 'Todo funciona', example: { estado: 'ok', base: 'ok' } })
  @ApiServiceUnavailableResponse({
    description: 'La API anda pero la base no responde',
    example: { mensaje: 'La base de datos no responde' },
  })
  async revisar(): Promise<{ estado: 'ok'; base: 'ok' }> {
    try {
      await this.dataSource.query('select 1');
    } catch {
      throw new ServiceUnavailableException({ mensaje: 'La base de datos no responde' });
    }
    return { estado: 'ok', base: 'ok' };
  }
}
