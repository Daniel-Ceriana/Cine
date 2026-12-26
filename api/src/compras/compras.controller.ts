import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  HttpCode,
  MessageEvent,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Sse,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle, ThrottlerGuard } from '@nestjs/throttler';
import type { ButacaOcupada, CalculoCompra, CompraDetalle, Reserva } from '@picture-house/compartido';
import type { Observable } from 'rxjs';
import { Publico } from '../auth/decoradores/publico.decorator.js';
import { SesionOpcional, UsuarioOpcional } from '../auth/decoradores/sesion-opcional.decorator.js';
import { UsuarioActual } from '../auth/decoradores/usuario-actual.decorator.js';
import type { UsuarioSesion } from '../auth/usuario-sesion.js';
import { ComprasService } from './compras.service.js';
import { BuscarEntradaDto, ButacasDto, CalcularDto, EleccionDto, PagarDto, ReservarDto } from './dto/compras.dto.js';
import { MapaService } from './mapa.service.js';
import { PagosService } from './pagos.service.js';
import { ReservasService } from './reservas.service.js';
import { SinCambios } from '../demo/sin-cambios.decorator.js';

const UN_MINUTO = 60_000;

// Frena a quien reserve una y otra vez sin pagar. El tope de butacas por compra ya limita cada reserva; esto, cuántas seguidas.
// En local todos los pedidos salen de la misma computadora: ahí molestaría al probar.
const LIMITE_RESERVAS = {
  default: { limit: () => (process.env.ENTORNO === 'produccion' ? 10 : 1000), ttl: 10 * UN_MINUTO },
};

@ApiTags('mapa de butacas')
@Publico()
@Controller('funciones/:id/butacas')
export class MapaController {
  constructor(private readonly mapa: MapaService) {}

  @Get()
  @ApiOperation({ summary: 'Butacas ocupadas de una función, sin datos de quien las compró' })
  ocupadas(@Param('id', ParseUUIDPipe) id: string): Promise<ButacaOcupada[]> {
    return this.mapa.ocupadas(id);
  }

  // SSE (Server-Sent Events): el navegador abre un pedido común y el servidor lo deja abierto y va escribiendo. Va en un solo
  // sentido, que es lo que hace falta (con WebSocket iría en los dos). @Sse() de Nest se suscribe al Observable y escribe cada
  // valor; cuando el navegador se va, se da de baja solo.
  // La web publicada se conecta directo a Render y no por Vercel, que corta los pedidos a los 2 minutos. Al ser otro dominio, el
  // navegador exige este permiso (CORS). Solo lo tiene esta ruta: es pública, no usa la sesión y no dice de quién es cada butaca.
  @Header('Access-Control-Allow-Origin', '*')
  @Sse('eventos')
  @ApiOperation({ summary: 'Cambios del mapa en vivo (SSE): eventos "butacas" y "latido"' })
  eventos(@Param('id', ParseUUIDPipe) id: string): Observable<MessageEvent> {
    return this.mapa.eventos(id);
  }
}

@ApiTags('reservas')
@ApiBearerAuth()
@SesionOpcional()
@Controller('reservas')
export class ReservasController {
  constructor(
    private readonly reservas: ReservasService,
    private readonly pagos: PagosService,
  ) {}

  @Post('calculo')
  @SinCambios()
  @HttpCode(200)
  @ApiOperation({ summary: 'Cuánto saldría una compra (no reserva nada)' })
  calcular(@Body() dto: CalcularDto, @UsuarioOpcional() sesion: UsuarioSesion | null): Promise<CalculoCompra> {
    return this.reservas.calcular(dto.funcion_id, dto.butacas, dto.eleccion, sesion);
  }

  @Post()
  @UseGuards(ThrottlerGuard)
  @Throttle(LIMITE_RESERVAS)
  @ApiOperation({ summary: 'Reservar butacas por unos minutos' })
  crear(@Body() dto: ReservarDto, @UsuarioOpcional() sesion: UsuarioSesion | null): Promise<Reserva> {
    return this.reservas.crear(dto.funcion_id, dto.butacas, sesion);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Cómo está la reserva, con la cuenta al día (para retomarla después de recargar)' })
  ver(@Param('id', ParseUUIDPipe) id: string, @UsuarioOpcional() sesion: UsuarioSesion | null): Promise<Reserva> {
    return this.reservas.ver(id, sesion);
  }

  @Put(':id')
  @ApiOperation({ summary: 'Guardar lo elegido: candy, puntos y crédito' })
  elegir(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: EleccionDto,
    @UsuarioOpcional() sesion: UsuarioSesion | null,
  ): Promise<Reserva> {
    return this.reservas.elegir(id, dto, sesion);
  }

  @Put(':id/butacas')
  @UseGuards(ThrottlerGuard) // el límite general: 30 por minuto
  @ApiOperation({ summary: 'Cambiar las butacas, o volver a tomar las mismas si la reserva venció' })
  cambiarButacas(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() { butacas }: ButacasDto,
    @UsuarioOpcional() sesion: UsuarioSesion | null,
  ): Promise<Reserva> {
    return this.reservas.cambiarButacas(id, butacas, sesion);
  }

  @Post(':id/pago')
  @HttpCode(200)
  @ApiOperation({ summary: 'Pagar (simulado). Si algo cambió desde que se vio la cuenta, no cobra' })
  pagar(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: PagarDto,
    @UsuarioOpcional() sesion: UsuarioSesion | null,
  ): Promise<CompraDetalle> {
    return this.pagos.pagar(id, dto, sesion);
  }

  @Delete(':id')
  @HttpCode(204)
  @ApiOperation({ summary: 'Abandonar la compra: libera las butacas' })
  soltar(@Param('id', ParseUUIDPipe) id: string, @UsuarioOpcional() sesion: UsuarioSesion | null): Promise<void> {
    return this.reservas.soltar(id, sesion);
  }
}

@ApiTags('entradas')
@Publico()
@UseGuards(ThrottlerGuard) // para que nadie pruebe códigos al azar
@Controller('entradas')
export class EntradasController {
  constructor(private readonly compras: ComprasService) {}

  // Es una consulta, pero va con POST: en la dirección, el email quedaría en los registros de los intermediarios
  @Post('buscar')
  @SinCambios()
  @HttpCode(200)
  @Throttle({ default: { limit: 10, ttl: UN_MINUTO } })
  @ApiOperation({ summary: 'Recuperar una entrada comprada sin cuenta, con su código y su email' })
  buscar(@Body() { codigo, email }: BuscarEntradaDto): Promise<CompraDetalle> {
    return this.compras.buscar(codigo, email);
  }
}

// Lo de la propia cuenta: acá la sesión es obligatoria
@ApiTags('mis compras')
@ApiBearerAuth()
@Controller()
export class MisComprasController {
  constructor(
    private readonly compras: ComprasService,
    private readonly reservas: ReservasService,
  ) {}

  @Get('usuarios/yo/compras')
  @ApiOperation({ summary: 'Mis compras, de la más nueva a la más vieja' })
  mias(@UsuarioActual() { id }: UsuarioSesion): Promise<CompraDetalle[]> {
    return this.compras.mias(id);
  }

  @Post('usuarios/yo/compras/:id/cancelar')
  @HttpCode(200)
  @ApiOperation({ summary: 'Cancelar una compra mía: el total vuelve como crédito' })
  cancelar(@Param('id', ParseUUIDPipe) id: string, @UsuarioActual() sesion: UsuarioSesion): Promise<CompraDetalle> {
    return this.compras.cancelar(id, sesion.id);
  }

  @Post('reservas/:id/cuenta')
  @HttpCode(200)
  @ApiOperation({ summary: 'Pasar a mi cuenta una reserva que empecé sin iniciar sesión' })
  vincular(@Param('id', ParseUUIDPipe) id: string, @UsuarioActual() sesion: UsuarioSesion): Promise<Reserva> {
    return this.reservas.vincular(id, sesion);
  }
}
