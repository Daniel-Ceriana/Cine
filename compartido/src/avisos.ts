export type TipoNotificacion = 'compra' | 'canje' | 'sistema' | 'cancelacion' | 'estreno';

// Aviso que se ve en "Mi perfil" (el sistema no envía mails)
export interface Notificacion {
  id: string;
  tipo: TipoNotificacion;
  titulo: string;
  mensaje: string;
  pelicula_id: string | null; // si es de una película (por ejemplo, abrió la venta), para ir a verla
  leida: boolean;
  created_at: string;
}
