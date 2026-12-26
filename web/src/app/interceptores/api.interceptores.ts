import { HttpErrorResponse, HttpInterceptorFn, HttpRequest, HttpResponse } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, finalize, from, switchMap, tap, throwError } from 'rxjs';
import { Auth } from '../services/auth';
import { DemoService } from '../services/demo-service';
import { ServidorService } from '../services/servidor-service';
import { ErrorApi } from './error-api';

// Un interceptor es una función por la que pasan TODOS los pedidos de HttpClient: puede cambiarlos antes de que salgan y
// mirar la respuesta cuando vuelve. Se registran en app.config.ts y se encadenan como capas: el pedido las atraviesa en ese
// orden y la respuesta vuelve al revés.

const esDeLaApi = (pedido: HttpRequest<unknown>) => pedido.url.startsWith('/api/');

// Capa 1: avisa si el servidor está tardando (lo muestra app-aviso-servidor)
export const demoraInterceptor: HttpInterceptorFn = (pedido, siguiente) =>
  esDeLaApi(pedido) ? siguiente(pedido).pipe(finalize(inject(ServidorService).seguir())) : siguiente(pedido);

// Capa 2: todo error de la API sale como ErrorApi, con el mensaje en castellano que mandó el servidor
export const erroresInterceptor: HttpInterceptorFn = (pedido, siguiente) =>
  esDeLaApi(pedido)
    ? siguiente(pedido).pipe(
        catchError((e: unknown) => throwError(() => (e instanceof HttpErrorResponse ? ErrorApi.desde(e) : e))),
      )
    : siguiente(pedido);

// Capa 3: agrega el token corto y, si venció, lo renueva y repite el pedido. La pantalla que lo hizo ni se entera.
export const sesionInterceptor: HttpInterceptorFn = (pedido, siguiente) => {
  // Las rutas de /api/auth no llevan token: usan la cookie. Dejarlas afuera también evita un círculo sin fin (renovar que
  // intenta renovarse). Tiene que ir ANTES del inject: Auth hace su primer pedido mientras se está creando.
  if (!esDeLaApi(pedido) || pedido.url.startsWith('/api/auth/')) return siguiente(pedido);

  const auth = inject(Auth);
  const conToken = () => {
    const token = auth.token();
    return token ? pedido.clone({ setHeaders: { Authorization: `Bearer ${token}` } }) : pedido;
  };

  const tokenUsado = auth.token();
  return siguiente(conToken()).pipe(
    catchError((e: unknown) => {
      const vencio = e instanceof HttpErrorResponse && e.status === 401 && tokenUsado !== null;
      if (!vencio) return throwError(() => e);

      // Si otro pedido ya renovó mientras este viajaba, alcanza con repetirlo con el token nuevo
      const renovado = auth.token() !== tokenUsado ? Promise.resolve(auth.token() !== null) : auth.renovar();
      // Se repite UNA vez: si vuelve a fallar, el error sigue de largo
      return from(renovado).pipe(switchMap((ok) => (ok ? siguiente(conToken()) : throwError(() => e))));
    }),
  );
};

// Capa 4: le pasa a DemoService la huella que viene en cada respuesta, también en los errores
export const demoInterceptor: HttpInterceptorFn = (pedido, siguiente) => {
  if (!esDeLaApi(pedido)) return siguiente(pedido);
  const demo = inject(DemoService);
  const mirar = (e: unknown) => {
    if (e instanceof HttpResponse || e instanceof HttpErrorResponse) demo.mirarHuella(e.headers.get('X-Demo'));
  };
  return siguiente(pedido).pipe(tap({ next: (e) => mirar(e), error: (e) => mirar(e) }));
};
