import type { PerfilPropio, Rol } from '@picture-house/compartido';

// Los tipos de las cuentas son los mismos que usa la API (carpeta compartido/)
export type { Rol } from '@picture-house/compartido';
export type UserModel = PerfilPropio;

export interface DatosRegistro {
  nombre: string;
  apellido: string;
  fecha_nacimiento: string;
  email: string;
  password: string;
}

export const RUTA_POR_ROL: Record<Rol, string> = {
  admin: '/admin/homeadmin',
  empleado_candy: '/candy',
  empleado_entradas: '/entradas',
  cliente: '/home',
};
