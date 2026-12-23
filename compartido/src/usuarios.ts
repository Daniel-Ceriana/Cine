// Roles de una cuenta. Son los mismos valores que acepta la columna usuarios.rol en la base.
export type Rol = 'cliente' | 'empleado_entradas' | 'empleado_candy' | 'admin';

// Qué clase de cuenta es, aparte de su rol (columna usuarios.tipo):
//  normal      -> se registró una persona
//  demo        -> cuenta de acceso rápido (una por rol): no se le puede cambiar el rol
//  propietario -> el dueño de la demo: un admin con permisos extra (P5g). Hay una sola
export type TipoCuenta = 'normal' | 'demo' | 'propietario';

// Los JSON de la API van en snake_case, como ya los usan los modelos de Angular.

// La cuenta propia: GET /api/usuarios/yo y lo que devuelve iniciar sesión
export interface PerfilPropio {
  id: string;
  email: string;
  nombre: string;
  apellido: string;
  fecha_nacimiento: string; // 'YYYY-MM-DD'
  rol: Rol;
  tipo: TipoCuenta;
  puntos: number;
  credito: number;
  created_at: string;
}

// Una cuenta en la pantalla de empleados
export interface CuentaPersonal {
  id: string;
  email: string;
  nombre: string;
  apellido: string;
  rol: Rol;
  tipo: TipoCuenta;
}

// Respuesta de registro, login, acceso rápido y renovar. El token largo NO viene acá: viaja en una cookie httpOnly,
// que el navegador guarda y manda solo, y que JavaScript no puede leer.
export interface RespuestaSesion {
  token: string; // token corto: va en el encabezado "Authorization: Bearer ..." de cada pedido
  usuario: PerfilPropio;
}
