import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { ApplicationConfig, provideBrowserGlobalErrorListeners, isDevMode } from '@angular/core';
import { provideRouter } from '@angular/router';
import { routes } from './app.routes';
import { demoInterceptor, demoraInterceptor, erroresInterceptor, sesionInterceptor } from './interceptores/api.interceptores';
import { provideServiceWorker } from '@angular/service-worker';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes),
    // El orden importa: el pedido pasa por demora -> errores -> sesión -> demo, y la respuesta vuelve al revés. Así la sesión ve el
    // 401 original y puede renovar antes de que se convierta en un mensaje para la pantalla.
    provideHttpClient(withInterceptors([demoraInterceptor, erroresInterceptor, sesionInterceptor, demoInterceptor])),
    // PWA: el service worker solo corre en el build de producción (no en ng serve).
    // Se registra cuando la app queda estable, o a los 30 s como máximo.
    provideServiceWorker('ngsw-worker.js', {
      enabled: !isDevMode(),
      registrationStrategy: 'registerWhenStable:30000'
    }),
  ]
};
