import { Body, Controller, HttpCode, Post, Req, Res, UnauthorizedException, UseGuards } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle, ThrottlerGuard } from '@nestjs/throttler';
import type { RespuestaSesion } from '@picture-house/compartido';
import type { Request, Response } from 'express';
import type { VariablesEntorno } from '../configuracion/variables-entorno.js';
import { aPerfil } from '../usuarios/usuarios.service.js';
import { AuthService } from './auth.service.js';
import { borrarCookie, guardarCookie, leerCookie } from './cookie-sesion.js';
import { Publico } from './decoradores/publico.decorator.js';
import { AccesoRapidoDto } from './dto/acceso-rapido.dto.js';
import { LoginDto } from './dto/login.dto.js';
import { RegistroDto } from './dto/registro.dto.js';
import { SesionAbierta, SesionesService } from './sesiones.service.js';
import { SinCambios } from '../demo/sin-cambios.decorator.js';

const UN_MINUTO = 60_000;

// Públicas porque son las que se usan cuando todavía no hay sesión (o el token corto venció).
// ThrottlerGuard cuenta los pedidos por IP y por ruta: al pasarse responde 429. Sin @Throttle vale el límite general de
// auth.module.ts (30 por minuto).
// @Res({ passthrough: true }): da acceso a la respuesta de Express (para la cookie) y Nest sigue armando el JSON.
@ApiTags('auth')
@Controller('auth')
@Publico()
@UseGuards(ThrottlerGuard)
export class AuthController {
  private readonly cookieSegura: boolean;

  constructor(
    private readonly auth: AuthService,
    private readonly sesiones: SesionesService,
    config: ConfigService<VariablesEntorno, true>,
  ) {
    this.cookieSegura = config.get('ENTORNO', { infer: true }) === 'produccion';
  }

  @Post('registro')
  @Throttle({ default: { limit: 5, ttl: 10 * UN_MINUTO } })
  @ApiOperation({ summary: 'Crear una cuenta de cliente y entrar' })
  async registro(@Body() datos: RegistroDto, @Res({ passthrough: true }) res: Response): Promise<RespuestaSesion> {
    return this.responder(await this.auth.registrar(datos), res);
  }

  @Post('login')
  @SinCambios()
  @HttpCode(200) // un POST responde 201 (creado) por defecto
  @Throttle({ default: { limit: 10, ttl: UN_MINUTO } })
  @ApiOperation({ summary: 'Entrar con email y contraseña' })
  async login(@Body() datos: LoginDto, @Res({ passthrough: true }) res: Response): Promise<RespuestaSesion> {
    return this.responder(await this.auth.ingresar(datos), res);
  }

  @Post('acceso-rapido')
  @SinCambios()
  @HttpCode(200)
  @ApiOperation({ summary: 'Entrar a una cuenta demo eligiendo el rol (404 si ACCESO_RAPIDO está en "no")' })
  async accesoRapido(
    @Body() { rol }: AccesoRapidoDto,
    @Res({ passthrough: true }) res: Response,
  ): Promise<RespuestaSesion> {
    return this.responder(await this.auth.accesoRapido(rol), res);
  }

  @Post('renovar')
  @SinCambios()
  @HttpCode(200)
  @ApiOperation({ summary: 'Cambiar la cookie de sesión por un token corto nuevo' })
  async renovar(@Req() req: Request, @Res({ passthrough: true }) res: Response): Promise<RespuestaSesion> {
    const sesion = await this.sesiones.renovar(leerCookie(req));
    if (!sesion) {
      borrarCookie(res, this.cookieSegura);
      throw new UnauthorizedException({ mensaje: 'Tu sesión venció. Volvé a iniciar sesión.' });
    }
    return this.responder(sesion, res);
  }

  @Post('logout')
  @SinCambios()
  @HttpCode(204) // sin contenido
  @ApiOperation({ summary: 'Cerrar la sesión de este dispositivo' })
  async logout(@Req() req: Request, @Res({ passthrough: true }) res: Response): Promise<void> {
    await this.sesiones.cerrar(leerCookie(req));
    borrarCookie(res, this.cookieSegura);
  }

  private responder({ token, tokenLargo, usuario }: SesionAbierta, res: Response): RespuestaSesion {
    if (tokenLargo) guardarCookie(res, tokenLargo, this.cookieSegura);
    return { token, usuario: aPerfil(usuario) };
  }
}
