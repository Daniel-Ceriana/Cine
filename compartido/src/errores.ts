// Forma de todo error que devuelve la API. La web lo muestra tal cual: el mensaje ya viene en castellano.
// `campo` aparece cuando el error es de un dato puntual del formulario (por ejemplo, "email").
export interface RespuestaError {
  mensaje: string;
  campo?: string;
}
