// En qué está la demo pública: GET /api/demo
export interface EstadoDemo {
  activa: boolean; // false = la API no reinicia nada
  acceso_rapido: boolean; // si se puede entrar con los botones, sin contraseña
  reiniciada_at: string | null;
  proximo_reinicio: string | null;
}
