export type {
  AccionLog,
  CambioLog,
  DetalleLog,
  EntidadLog,
  ItemFuncionLog,
  ItemProductoLog,
  RenglonLog as LogModel,
  UsuarioLog,
} from '@picture-house/compartido';

// Lo que se puede filtrar en la pantalla ('' = todos)
export interface FiltrosLog {
  usuarioId: string;
  accion: string;
  entidad: string;
  desde: string; // 'YYYY-MM-DD' en hora argentina
  hasta: string;
}
