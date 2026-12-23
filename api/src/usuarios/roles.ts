import type { Rol } from '@picture-house/compartido';

// compartido/ tiene solo el TIPO Rol, que desaparece al compilar. Para validar en ejecución hace falta la lista real.
export const ROLES: Rol[] = ['cliente', 'empleado_entradas', 'empleado_candy', 'admin'];
