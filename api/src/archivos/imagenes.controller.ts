import {
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiBody, ApiConsumes, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Imagen } from '@picture-house/compartido';
import { Roles } from '../auth/decoradores/roles.decorator.js';
import { UsuarioActual } from '../auth/decoradores/usuario-actual.decorator.js';
import { PropietarioGuard } from '../auth/guards/propietario.guard.js';
import type { UsuarioSesion } from '../auth/usuario-sesion.js';
import { CarpetaDto } from './dto/carpeta.dto.js';
import { ImagenesService } from './imagenes.service.js';

const MAXIMO_BYTES = 2 * 1024 * 1024; // 2 MB

@ApiTags('admin · imágenes')
@ApiBearerAuth()
@Roles('admin')
@Controller('admin/imagenes')
export class ImagenesController {
  constructor(private readonly imagenes: ImagenesService) {}

  @Get()
  @ApiOperation({ summary: 'Galería de imágenes aprobadas' })
  galeria(@Query() { carpeta }: CarpetaDto): Promise<Imagen[]> {
    return this.imagenes.galeria(carpeta);
  }

  // Un archivo no viaja como JSON sino como "multipart/form-data", y eso lo lee Multer. Un interceptor de Nest envuelve al
  // controlador: este separa el campo "archivo" y lo deja en memoria (sin dirección de disco: el de Render se borra solo).
  // Los guards corren ANTES que los interceptores: a quien no es el propietario se le contesta 403 sin leerle el archivo.
  @Post()
  @UseGuards(PropietarioGuard)
  @UseInterceptors(FileInterceptor('archivo', { limits: { fileSize: MAXIMO_BYTES, files: 1 } }))
  @ApiOperation({ summary: 'Subir una imagen a la galería (solo el propietario): JPG, PNG o WebP de hasta 2 MB' })
  @ApiConsumes('multipart/form-data')
  @ApiBody({ schema: { type: 'object', properties: { archivo: { type: 'string', format: 'binary' } } } })
  subir(
    @UploadedFile() archivo: Express.Multer.File | undefined,
    @Query() { carpeta }: CarpetaDto,
    @UsuarioActual() actor: UsuarioSesion,
  ): Promise<Imagen> {
    return this.imagenes.subir(archivo, carpeta, actor);
  }

  @Delete(':id')
  @UseGuards(PropietarioGuard)
  @HttpCode(204)
  @ApiOperation({ summary: 'Eliminar una imagen subida que nadie esté usando (solo el propietario)' })
  eliminar(@Param('id', ParseUUIDPipe) id: string, @UsuarioActual() actor: UsuarioSesion): Promise<void> {
    return this.imagenes.eliminar(id, actor);
  }
}
