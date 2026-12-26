// Por qué falló, cuando la pantalla tiene que hacer algo distinto según el caso (y no solo mostrar el mensaje)
export type MotivoError =
  | 'butacas_ocupadas' // `butacas` dice cuáles: las demás se pueden conservar
  | 'reserva_vencida'
  | 'calculo_cambiado' // cambió un precio o un beneficio: hay que mostrar la cuenta nueva y volver a confirmar
  | 'edad';

// Forma de todo error que devuelve la API. La web lo muestra tal cual: el mensaje ya viene en castellano.
// `campo` aparece cuando el error es de un dato puntual del formulario (por ejemplo, "email").
export interface RespuestaError {
  mensaje: string;
  campo?: string;
  motivo?: MotivoError;
  butacas?: string[];
}
