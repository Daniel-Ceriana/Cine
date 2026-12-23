import { HttpClient } from '@angular/common/http';
import { computed, inject, Service, signal } from '@angular/core';
import type { RespuestaSesion } from '@picture-house/compartido';
import { firstValueFrom } from 'rxjs';
import { ErrorApi } from '../interceptores/error-api';
import { DatosRegistro, Rol, UserModel } from '../modelos/user-model';

// Recuerda que en este navegador se inició sesión. NO es el token ni sirve para entrar: solo evita que un visitante espere a
// que el servidor despierte para enterarse de que no tiene sesión (la cookie es httpOnly y desde acá no se puede ver).
const MARCA_SESION = 'hay-sesion';

// La sesión contra la API de Nest. Dos tokens:
//  * el corto (10 min) vive en esta variable y va en cada pedido (interceptores/api.interceptores.ts). Al recargar se pierde.
//  * el largo está en una cookie que maneja el navegador; con él se pide otro corto (renovar).
@Service()
export class Auth {
  private http = inject(HttpClient);

  private _token = signal<string | null>(null);
  private _perfil = signal<UserModel | null>(null);

  readonly token = this._token.asReadonly();
  readonly perfil = this._perfil.asReadonly();
  readonly haySesion = computed(() => this._perfil() !== null);
  readonly rol = computed<Rol | null>(() => this._perfil()?.rol ?? null);

  // La renovación en curso, si hay una (ver renovar)
  private renovacion: Promise<boolean> | null = null;

  // Se resuelve cuando ya se sabe si hay sesión (y de quién es) al abrir la aplicación
  private inicio: Promise<unknown>;

  constructor() {
    this.inicio = localStorage.getItem(MARCA_SESION) ? this.renovar() : Promise.resolve();
  }

  // Los guards esperan esto antes de decidir, para no juzgar con la sesión todavía sin cargar
  async esperarInicio(): Promise<void> {
    await this.inicio;
  }

  async signIn(email: string, password: string): Promise<void> {
    await this.entrar('login', { email, password });
  }

  // Crea la cuenta y deja la sesión iniciada
  async signUp(datos: DatosRegistro): Promise<void> {
    await this.entrar('registro', datos);
  }

  // Cuentas demo: se elige el rol y no hay contraseña
  async accesoRapido(rol: Rol): Promise<void> {
    await this.entrar('acceso-rapido', { rol });
  }

  async signOut(): Promise<void> {
    try {
      await firstValueFrom(this.http.post('/api/auth/logout', {}));
    } finally {
      this.olvidar(); // aunque falle la conexión, en este dispositivo la sesión se cierra
    }
  }

  // Pide un token corto nuevo. Devuelve si se pudo.
  // Si vence el token y hay cinco pedidos en el aire, los cinco llaman acá: el primero hace el pedido y los demás esperan
  // la misma promesa. Así se renueva una sola vez.
  renovar(): Promise<boolean> {
    this.renovacion ??= this.pedirRenovacion().finally(() => (this.renovacion = null));
    return this.renovacion;
  }

  private async pedirRenovacion(): Promise<boolean> {
    try {
      this.aplicar(await firstValueFrom(this.http.post<RespuestaSesion>('/api/auth/renovar', {})));
      return true;
    } catch (e) {
      // 401 = la sesión terminó. Con otro error (sin internet, el servidor caído) puede seguir viva: la marca queda y se
      // vuelve a intentar en el próximo pedido o al recargar.
      if (e instanceof ErrorApi && e.estado === 401) this.olvidar();
      return false;
    }
  }

  // Vuelve a leer el perfil (por ejemplo, para ver el saldo de puntos actualizado después de una compra)
  async refrescarPerfil(): Promise<void> {
    if (!this.haySesion()) return;
    try {
      this._perfil.set(await firstValueFrom(this.http.get<UserModel>('/api/usuarios/yo')));
    } catch {
      // si falla, queda el perfil anterior
    }
  }

  private async entrar(ruta: string, datos: object): Promise<void> {
    this.aplicar(await firstValueFrom(this.http.post<RespuestaSesion>(`/api/auth/${ruta}`, datos)));
  }

  private aplicar({ token, usuario }: RespuestaSesion): void {
    this._token.set(token);
    this._perfil.set(usuario);
    localStorage.setItem(MARCA_SESION, '1');
  }

  private olvidar(): void {
    this._token.set(null);
    this._perfil.set(null);
    localStorage.removeItem(MARCA_SESION);
  }
}
