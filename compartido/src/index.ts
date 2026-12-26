// Punto de entrada de @picture-house/compartido: todo lo que se exporta acá lo pueden importar web/ y api/.
export type { MotivoError, RespuestaError } from './errores.js';
export type { CuentaPersonal, PerfilPropio, RespuestaSesion, Rol, TipoCuenta } from './usuarios.js';
export type { AccionLog, EntidadLog } from './log.js';
export type {
  AlcanceModificar,
  CarpetaImagen,
  FormatoSala,
  Funcion,
  Genero,
  IdiomaFuncion,
  Imagen,
  OcupacionButaca,
  Pelicula,
  ResumenCancelacion,
  Sala,
  SalaConFunciones,
  ValorConfiguracion,
} from './catalogo.js';
export type { CategoriaConProductos, CategoriaProducto, Combo, ComboItem, Producto } from './candy.js';
export type {
  Cupon,
  CuponAplicable,
  MiCupon,
  MovimientoCredito,
  MovimientoPuntos,
  Promocion2x1,
  Recompensa,
  TipoCupon,
  TipoMovimientoPuntos,
  TipoRecompensa,
} from './beneficios.js';
export type {
  BeneficioCompra,
  ButacaOcupada,
  CalculoCompra,
  CambioButaca,
  ComboElegido,
  CompraDetalle,
  CompraItem,
  EleccionCompra,
  ProductoElegido,
  Reserva,
} from './compras.js';
