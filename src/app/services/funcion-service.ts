import { Service, inject } from '@angular/core';
import { SupabaseService } from './supabase-service';
import { precioVigente } from '../utilidades/precio-funcion';
import {
  FuncionConRelaciones,
  IdiomaFuncion,
  ResumenCancelacion,
  CrearFuncionesParams,
  ModificarFuncionesParams,
} from '../modelos/funcion-model';

const SELECT_CON_RELACIONES =
  '*, peliculas(nombre, duracion_minutos, imagen_url, fecha_estreno, restriccion_edad, precio_preventa, dias_preventa), salas(numero, nombre, formato)';

@Service()
export class FuncionService {
  private supabase = inject(SupabaseService);
  private tabla = 'funciones';

  async getById(id: string): Promise<FuncionConRelaciones> {
    const { data, error } = await this.supabase.client
      .from(this.tabla)
      .select(SELECT_CON_RELACIONES)
      .eq('id', id)
      .single();

    if (error) throw error;
    return data as unknown as FuncionConRelaciones;
  }

  async getAll(): Promise<FuncionConRelaciones[]> {
    const { data, error } = await this.supabase.client
      .from(this.tabla)
      .select(SELECT_CON_RELACIONES)
      .order('inicio');

    if (error) throw error;
    return data as unknown as FuncionConRelaciones[];
  }

  // Todas las funciones de una película, también las pasadas y las canceladas (para el admin)
  async getDePelicula(peliculaId: string): Promise<FuncionConRelaciones[]> {
    const { data, error } = await this.supabase.client
      .from(this.tabla)
      .select(SELECT_CON_RELACIONES)
      .eq('pelicula_id', peliculaId)
      .order('inicio');

    if (error) throw error;
    return data as unknown as FuncionConRelaciones[];
  }

  // Funciones activas de una película que todavía no empezaron (para la cartelera del cliente)
  async getProximasDePelicula(peliculaId: string): Promise<FuncionConRelaciones[]> {
    const { data, error } = await this.supabase.client
      .from(this.tabla)
      .select(SELECT_CON_RELACIONES)
      .eq('pelicula_id', peliculaId)
      .eq('activa', true)
      .gte('inicio', new Date().toISOString())
      .order('inicio');

    if (error) throw error;
    return data as unknown as FuncionConRelaciones[];
  }

  // Ids de las películas que hoy tienen alguna función en preventa. La base solo filtra lo grueso
  // (activas y futuras); si la película tiene preventa y hoy rige la preventa lo decide precioVigente,
  // la misma regla que ve el cliente en el detalle y que aplica reservar_butacas.
  async getPeliculasEnPreventa(): Promise<Set<string>> {
    const { data, error } = await this.supabase.client
      .from(this.tabla)
      .select(SELECT_CON_RELACIONES)
      .eq('activa', true)
      .gte('inicio', new Date().toISOString());

    if (error) throw error;
    const funciones = data as unknown as FuncionConRelaciones[];
    return new Set(funciones.filter((f) => precioVigente(f).estado === 'preventa').map((f) => f.pelicula_id));
  }

  // Idiomas y formatos de las funciones futuras activas, por película: de ahí salen las opciones de los filtros del buscador
  async getOfertaPorPelicula(): Promise<Map<string, { idiomas: IdiomaFuncion[]; formatos: string[] }>> {
    const { data, error } = await this.supabase.client
      .from(this.tabla)
      .select('pelicula_id, idioma, salas(formato)')
      .eq('activa', true)
      .gte('inicio', new Date().toISOString());

    if (error) throw error;

    const oferta = new Map<string, { idiomas: IdiomaFuncion[]; formatos: string[] }>();
    for (const f of data as unknown as { pelicula_id: string; idioma: IdiomaFuncion; salas: { formato: string } }[]) {
      const actual = oferta.get(f.pelicula_id) ?? { idiomas: [], formatos: [] };
      if (!actual.idiomas.includes(f.idioma)) actual.idiomas.push(f.idioma);
      if (!actual.formatos.includes(f.salas.formato)) actual.formatos.push(f.salas.formato);
      oferta.set(f.pelicula_id, actual);
    }
    return oferta;
  }

  // Funciones activas de una serie desde un momento en adelante (para precargar el modificar)
  async getSerieDesde(serieId: string, desdeIso: string): Promise<FuncionConRelaciones[]> {
    const { data, error } = await this.supabase.client
      .from(this.tabla)
      .select(SELECT_CON_RELACIONES)
      .eq('serie_id', serieId)
      .eq('activa', true)
      .gte('inicio', desdeIso)
      .order('inicio');

    if (error) throw error;
    return data as unknown as FuncionConRelaciones[];
  }

  // Una función por cada fecha y hora; la base (script 020) asigna la sala. Es todo o nada: si alguna no tiene
  // sala libre no se crea ninguna y el error dice cuáles fueron.
  async crearVarias(params: CrearFuncionesParams): Promise<number> {
    const { data, error } = await this.supabase.client.rpc('crear_funciones_horarios', {
      p_pelicula_id: params.pelicula_id,
      p_fechas: params.fechas,
      p_horas: params.horas,
      p_formato: params.formato,
      p_idioma: params.idioma,
      p_precio_base: params.precio_base,
      p_con_preventa: params.con_preventa,
    });

    if (error) throw error;
    return data as number;
  }

  // Modifica una función o esa y las siguientes de su serie (ver modificar_funciones en el SQL)
  async modificarVarias(params: ModificarFuncionesParams): Promise<number> {
    const { data, error } = await this.supabase.client.rpc('modificar_funciones', {
      p_funcion_id: params.funcion_id,
      p_alcance: params.alcance,
      p_fechas: params.fechas,
      p_hora: params.hora,
      p_pelicula_id: params.pelicula_id,
      p_formato: params.formato,
      p_idioma: params.idioma,
      p_precio_base: params.precio_base,
      p_con_preventa: params.con_preventa,
    });

    if (error) throw error;
    return data as number;
  }

  // Qué pasaría si se cancelan estas funciones: cuántas compras afecta y cuánto crédito se acredita
  async resumenCancelacion(ids: string[]): Promise<ResumenCancelacion> {
    const { data, error } = await this.supabase.client.rpc('resumen_cancelacion', { p_funcion_ids: ids });
    if (error) throw error;
    return data as ResumenCancelacion;
  }

  // Cancela la función (no se borra: queda activa = false para conservar el historial).
  // La base compensa a los compradores: crédito por el total y una notificación a quienes tienen cuenta.
  async cancelar(id: string): Promise<ResumenCancelacion> {
    const { data, error } = await this.supabase.client.rpc('cancelar_funcion', { p_funcion_id: id });
    if (error) throw error;
    return data as ResumenCancelacion;
  }
}
