// Valores del log de actividad. La base los controla con un check (última garantía) y TypeScript con estos tipos:
// si se agrega uno nuevo, hay que sumarlo acá Y en una migración que actualice el check de log_actividad.
export type AccionLog =
  | 'crear'
  | 'modificar'
  | 'eliminar'
  | 'activar'
  | 'desactivar'
  | 'cancelar'
  | 'cambiar_rol'
  | 'validar_entrada'
  | 'entregar_candy';

export type EntidadLog =
  | 'funcion'
  | 'pelicula'
  | 'sala'
  | 'producto'
  | 'categoria'
  | 'combo'
  | 'combo_productos'
  | 'cupon'
  | 'recompensa'
  | 'configuracion'
  | 'empleado'
  | 'compra'
  | 'imagen'
  | 'promocion';
