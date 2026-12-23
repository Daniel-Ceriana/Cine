import { SetMetadata } from '@nestjs/common';
import type { Rol } from '@picture-house/compartido';

export const CLAVE_ROLES = 'roles';

// @Roles('admin'): solo esos roles. Va sobre una ruta o sobre el controlador entero; lo controla RolesGuard.
// Sin este decorador alcanza con tener sesión.
export const Roles = (...roles: Rol[]) => SetMetadata(CLAVE_ROLES, roles);
