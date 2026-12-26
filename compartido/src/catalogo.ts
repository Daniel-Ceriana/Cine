// El catálogo tal como lo devuelve la API. Lo usan los servicios de Nest y los modelos de Angular.

export type TipoButaca = 'normal' | 'accesible' | 'vip';

export type FormatoSala = '2D' | '3D' | '4D' | '5D';
export type IdiomaFuncion = 'castellano' | 'subtitulada';

export interface Genero {
  id: number;
  nombre: string;
}

export interface Pelicula {
  id: string;
  nombre: string;
  sinopsis: string;
  imagen_url: string;
  duracion_minutos: number;
  restriccion_edad: number;
  fecha_estreno: string; // 'YYYY-MM-DD'
  precio_preventa: number; // precio especial antes del estreno (0 si no hay preventa)
  dias_preventa: number; // cuántos días antes del estreno abre la venta (0 = sin preventa)
  activa: boolean;
  destacada: boolean;
  created_at: string;
  generos: Genero[];
}

export interface Sala {
  id: string;
  numero: number;
  nombre: string;
  formato: FormatoSala; // toda función de la sala se proyecta en este formato
  activa: boolean;
  created_at: string;
}

// Sala con cuántas funciones tiene, para la administración
export interface SalaConFunciones extends Sala {
  funciones: number; // todas las que tuvo alguna vez: con alguna, no se puede eliminar
  proximas: number; // activas y por venir
}

export interface ValorConfiguracion {
  clave: string;
  valor: number;
  descripcion: string | null;
}

// Una función con los datos de su película y de su sala que necesitan las pantallas
export interface Funcion {
  id: string;
  pelicula_id: string;
  sala_id: string;
  serie_id: string | null; // las funciones creadas juntas, con el mismo horario, comparten serie
  inicio: string; // ISO en UTC
  fin_bloqueo: string; // hasta cuándo ocupa la sala: película + 30 min de limpieza, múltiplo de 5
  idioma: IdiomaFuncion;
  precio_base: number;
  con_preventa: boolean; // se puede comprar antes del estreno, al precio de preventa de la película
  activa: boolean;
  created_at: string;
  peliculas: Pick<
    Pelicula,
    'nombre' | 'duracion_minutos' | 'imagen_url' | 'fecha_estreno' | 'restriccion_edad' | 'precio_preventa' | 'dias_preventa'
  >;
  salas: Pick<Sala, 'numero' | 'nombre' | 'formato'>;
}

// 'una': solo esa función. 'siguientes': esa y las que siguen de su serie
export type AlcanceModificar = 'una' | 'siguientes';

// Qué pasa (o qué pasó) con las compras al cancelar funciones
export interface ResumenCancelacion {
  funciones: number;
  compras_con_cuenta: number; // reciben el total como crédito y una notificación
  credito_total: number;
  compras_anonimas: number; // se cancelan, pero no hay cuenta donde avisar ni acreditar
  total_anonimas: number;
  anonimas: { nombre: string; email: string; codigo: string; total: number; pelicula: string; inicio: string }[];
}

// Butaca tomada de una función con los datos de su compra (solo para el admin)
export interface OcupacionButaca {
  id: string;
  compra_id: string;
  funcion_id: string;
  butaca_codigo: string;
  precio: number;
  con_puntos: boolean;
  estado: 'reservada' | 'vendida';
  reservada_hasta: string | null; // null si ya está vendida
  compras: {
    nombre: string | null; // null: alguien sin cuenta que todavía no llegó al pago
    email: string | null;
    estado: 'pendiente' | 'pagada';
    total: number;
    candy_subtotal: number;
    candy_descuento: number;
    usuario_id: string | null;
    pagada_at: string | null;
    created_at: string;
  };
}

export type CarpetaImagen = 'peliculas' | 'productos' | 'combos';

// Una imagen aprobada de la galería
export interface Imagen {
  id: string;
  url: string;
  nombre: string;
  carpeta: CarpetaImagen;
  base: boolean; // viene con el proyecto: no se puede eliminar
}
