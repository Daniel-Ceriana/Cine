import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import type { Rol } from '../modelos/user-model';
import { routes } from '../app.routes';
import { Auth } from '../services/auth';
import { confirmarDescartar } from './salida-guard';

@Component({ template: '' })
class PantallaVacia {}

// Las rutas de verdad, con sus guards, pero con pantallas vacías: acá solo importa a dónde se llega
const sinPantallas = (lista: typeof routes): typeof routes =>
  lista.map(({ loadComponent, canDeactivate, children, ...ruta }) => ({
    ...ruta,
    ...(loadComponent && { component: PantallaVacia }),
    ...(children && { children: sinPantallas(children) }),
  }));

describe('quién entra a cada pantalla', () => {
  const llegarA = async (direccion: string, rol: Rol | null): Promise<string> => {
    const auth = { esperarInicio: async () => {}, haySesion: () => rol !== null, rol: () => rol };
    TestBed.configureTestingModule({
      providers: [provideRouter(sinPantallas(routes)), { provide: Auth, useValue: auth }],
    });
    await (await RouterTestingHarness.create()).navigateByUrl(direccion);
    return TestBed.inject(Router).url;
  };

  // Pantalla que se pide, con qué rol (null = sin sesión) y a dónde se llega
  it.each<[string, Rol | null, string]>([
    // Lo público: el personal va a su panel
    ['/home', null, '/home'],
    ['/home', 'cliente', '/home'],
    ['/home', 'admin', '/admin/homeadmin'],
    ['/home', 'empleado_entradas', '/entradas'],
    ['/home', 'empleado_candy', '/candy'],
    ['/comprar/f1/pago', null, '/comprar/f1/pago'],
    ['/comprar/f1/pago', 'admin', '/admin/homeadmin'],
    // Lo de una cuenta
    ['/perfil', null, '/no-autorizado'],
    ['/perfil', 'cliente', '/perfil'],
    // Cada empleado, solo a su sector
    ['/entradas', 'empleado_entradas', '/entradas'],
    ['/entradas', 'admin', '/entradas'],
    ['/entradas', 'empleado_candy', '/no-autorizado'],
    ['/candy', 'empleado_candy', '/candy'],
    ['/candy', 'empleado_entradas', '/no-autorizado'],
    ['/candy', 'cliente', '/no-autorizado'],
    // El panel, con lo que tiene adentro
    ['/admin/cupones', 'admin', '/admin/cupones'],
    ['/admin/cupones', 'cliente', '/no-autorizado'],
    ['/admin/cupones', 'empleado_entradas', '/no-autorizado'],
    ['/admin/cupones', null, '/no-autorizado'],
    // Con sesión no hace falta volver a iniciarla
    ['/login', null, '/login'],
    ['/login', 'cliente', '/home'],
    ['/register', 'admin', '/admin/homeadmin'],
    // Direcciones viejas o que no existen
    ['/funcion/f1/butacas', null, '/comprar/f1/butacas'],
    ['/no-existe', null, '/home'],
  ])('%s como %s: %s', async (direccion, rol, destino) => {
    expect(await llegarA(direccion, rol)).toBe(destino);
  });
});

describe('salir de un formulario', () => {
  it('pregunta solo si hay cambios, y respeta la respuesta', () => {
    const preguntar = vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true);
    expect(confirmarDescartar(false)).toBe(true);
    expect(preguntar).not.toHaveBeenCalled();
    expect(confirmarDescartar(true)).toBe(false);
    expect(confirmarDescartar(true)).toBe(true);
    preguntar.mockRestore();
  });
});
