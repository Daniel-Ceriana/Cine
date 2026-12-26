import { HttpClient } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import type { CarpetaImagen, Imagen } from '@picture-house/compartido';
import { firstValueFrom } from 'rxjs';

// La galería de imágenes aprobadas. La ve cualquier admin; subir y eliminar, solo el propietario (lo controla la API).
@Service()
export class ImagenService {
  private http = inject(HttpClient);

  getGaleria(carpeta: CarpetaImagen): Promise<Imagen[]> {
    return firstValueFrom(this.http.get<Imagen[]>('/api/admin/imagenes', { params: { carpeta } }));
  }

  // FormData es la forma de mandar un archivo. No hay que poner el Content-Type a mano: el navegador agrega el suyo, con la
  // marca que separa las partes; si se lo pisa, el servidor no puede leer el archivo.
  subir(carpeta: CarpetaImagen, archivo: File): Promise<Imagen> {
    const datos = new FormData();
    datos.append('archivo', archivo);
    return firstValueFrom(this.http.post<Imagen>('/api/admin/imagenes', datos, { params: { carpeta } }));
  }

  // Si alguien la está usando, la API la rechaza y dice quién
  eliminar(id: string): Promise<void> {
    return firstValueFrom(this.http.delete<void>(`/api/admin/imagenes/${id}`));
  }
}
