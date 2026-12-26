import { HttpClient } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import {
  CrearFuncionesParams,
  FuncionConRelaciones,
  IdiomaFuncion,
  ModificarFuncionesParams,
  ResumenCancelacion,
} from '../modelos/funcion-model';
import { partesAr } from '../utilidades/fechas-ar';
import { precioVigente } from '../utilidades/precio-funcion';

// Las funciones salen de la API. Las rutas públicas muestran solo las activas que no empezaron; las de /admin, todas (también
// las pasadas y las canceladas). La lista siempre viene ordenada por inicio.
@Service()
export class FuncionService {
  private http = inject(HttpClient);

  // Una función, para comprar entradas
  getById(id: string): Promise<FuncionConRelaciones> {
    return firstValueFrom(this.http.get<FuncionConRelaciones>(`/api/funciones/${id}`));
  }

  // Funciones de una película que todavía no empezaron (para la cartelera del cliente)
  getProximasDePelicula(peliculaId: string): Promise<FuncionConRelaciones[]> {
    return firstValueFrom(
      this.http.get<FuncionConRelaciones[]>('/api/funciones', { params: { pelicula_id: peliculaId } }),
    );
  }

  // Ids de las películas que hoy tienen alguna función en preventa. Si hoy rige la preventa lo decide precioVigente, la misma
  // regla que ve el cliente en el detalle.
  async getPeliculasEnPreventa(): Promise<Set<string>> {
    const funciones = await this.getProximas();
    return new Set(funciones.filter((f) => precioVigente(f).estado === 'preventa').map((f) => f.pelicula_id));
  }

  // Idiomas y formatos de las funciones por venir, por película: de ahí salen las opciones de los filtros del buscador
  async getOfertaPorPelicula(): Promise<Map<string, { idiomas: IdiomaFuncion[]; formatos: string[] }>> {
    const oferta = new Map<string, { idiomas: IdiomaFuncion[]; formatos: string[] }>();
    for (const f of await this.getProximas()) {
      const actual = oferta.get(f.pelicula_id) ?? { idiomas: [], formatos: [] };
      if (!actual.idiomas.includes(f.idioma)) actual.idiomas.push(f.idioma);
      if (!actual.formatos.includes(f.salas.formato)) actual.formatos.push(f.salas.formato);
      oferta.set(f.pelicula_id, actual);
    }
    return oferta;
  }

  private getProximas(): Promise<FuncionConRelaciones[]> {
    return firstValueFrom(this.http.get<FuncionConRelaciones[]>('/api/funciones'));
  }

  // ---- Administración ----

  getParaAdmin(id: string): Promise<FuncionConRelaciones> {
    return firstValueFrom(this.http.get<FuncionConRelaciones>(`/api/admin/funciones/${id}`));
  }

  getAll(): Promise<FuncionConRelaciones[]> {
    return firstValueFrom(this.http.get<FuncionConRelaciones[]>('/api/admin/funciones'));
  }

  // Todas las funciones de una película, también las pasadas y las canceladas
  getDePelicula(peliculaId: string): Promise<FuncionConRelaciones[]> {
    return firstValueFrom(
      this.http.get<FuncionConRelaciones[]>('/api/admin/funciones', { params: { pelicula_id: peliculaId } }),
    );
  }

  // Las funciones de la serie de `base` que cambian con "esta y las siguientes": activas, que no empezaron y desde ese día.
  // Es el mismo criterio que usa la API al guardar. Se buscan entre todas, no solo en las de su película: a una función
  // suelta se le puede cambiar la película y sigue siendo de la serie.
  async getSerieDesde(base: FuncionConRelaciones): Promise<FuncionConRelaciones[]> {
    if (!base.serie_id) return [];
    const desde = partesAr(base.inicio).fecha;
    const ahora = Date.now();
    return (await this.getAll()).filter(
      (f) =>
        f.serie_id === base.serie_id &&
        f.activa &&
        partesAr(f.inicio).fecha >= desde &&
        new Date(f.inicio).getTime() > ahora,
    );
  }

  // Una función por cada fecha y hora; la sala la asigna la API. Es todo o nada: si alguna no tiene sala libre no se crea
  // ninguna y el error dice cuáles fueron.
  async crearVarias(params: CrearFuncionesParams): Promise<number> {
    const { cantidad } = await firstValueFrom(this.http.post<{ cantidad: number }>('/api/admin/funciones', params));
    return cantidad;
  }

  // Modifica una función, o esa y las siguientes de su serie
  async modificarVarias({ funcion_id, ...params }: ModificarFuncionesParams): Promise<number> {
    const { cantidad } = await firstValueFrom(
      this.http.put<{ cantidad: number }>(`/api/admin/funciones/${funcion_id}`, params),
    );
    return cantidad;
  }

  // Qué pasaría si se cancelan estas funciones: cuántas compras afecta y cuánto crédito se acredita.
  // Es un POST porque la lista de ids puede ser larga para una dirección, pero no cambia nada.
  resumenCancelacion(ids: string[]): Promise<ResumenCancelacion> {
    return firstValueFrom(this.http.post<ResumenCancelacion>('/api/admin/funciones/resumen-cancelacion', { ids }));
  }

  // Cancela la función (no se borra: queda activa = false para conservar el historial).
  // La API compensa a los compradores: crédito por el total y una notificación a quienes tienen cuenta.
  cancelar(id: string): Promise<ResumenCancelacion> {
    return firstValueFrom(this.http.post<ResumenCancelacion>(`/api/admin/funciones/${id}/cancelar`, {}));
  }
}
