import { Component, computed, inject, signal } from '@angular/core';
import { Router} from '@angular/router';
import {
  form,
  FormField,
  required,
  email,
  minLength,
  maxLength,
  pattern,
  validate,
  submit,
} from '@angular/forms/signals';
import { DemoService } from '../../../services/demo-service';
import { Auth } from '../../../services/auth';
import { rutaParaVolver } from '../../../utilidades/volver';
import { ConfirmarSalida, confirmarDescartar } from '../../../guards/salida-guard';

import { Rol, RUTA_POR_ROL } from '../../../modelos/user-model';




// Acceso rápido: una cuenta demo por rol, sin contraseña (POST /api/auth/acceso-rapido). Las crea la API al arrancar si
// ACCESO_RAPIDO=si, y ella misma dice si hay que mostrar los botones (GET /api/demo).
const ACCESOS_RAPIDOS: { etiqueta: string; rol: Rol }[] = [
  { etiqueta: 'Cliente', rol: 'cliente' },
  { etiqueta: 'Empleado de entradas', rol: 'empleado_entradas' },
  { etiqueta: 'Empleado de candy', rol: 'empleado_candy' },
  { etiqueta: 'Admin', rol: 'admin' },
];

@Component({
  imports: [FormField],
  selector: 'app-login',
  // styleUrl: './login.css',
  styleUrls: ['./login.css','../stylesCompartidos/forms.css'],
  templateUrl: './login.html',
})
export class Login implements ConfirmarSalida {
  private auth = inject(Auth);
  private router = inject(Router);

  errorMsg = signal('');
  entrandoRapido = signal(false);

  private demo = inject(DemoService);
  accesosRapidos = computed(() => (this.demo.estado()?.acceso_rapido ? ACCESOS_RAPIDOS : []));


private model = signal({
    email: '',
    password: '',
  });

  

  loginForm = form(this.model,(p)=>{

    required(p.email, { message: 'El email es obligatorio' });
    email(p.email, { message: 'El email no es válido' });

    required(p.password, { message: 'La contraseña es obligatoria' });
  })


  // canDeactivate: si el formulario tiene cambios sin guardar, se pide confirmación antes de salir
  puedeSalir(): boolean {
    return confirmarDescartar(this.loginForm().dirty());
  }

  async entrarComo(rol: Rol) {
    this.errorMsg.set('');
    this.entrandoRapido.set(true);
    try {
      await this.auth.accesoRapido(rol);
      this.irAlInicio();
    } catch (e: any) {
      this.errorMsg.set(e?.message ?? 'No se pudo iniciar sesión');
    } finally {
      this.entrandoRapido.set(false);
    }
  }

  // Cada rol tiene su pantalla de entrada
  private irAlInicio() {
    this.loginForm().reset(); // ya se entró: salir no es perder cambios
    const rol = this.auth.rol() ?? 'cliente';
    const volver = rol === 'cliente' ? rutaParaVolver(this.router) : null; // estaba en medio de una compra
    this.router.navigateByUrl(volver ?? RUTA_POR_ROL[rol]);
  }

  async onSubmit(event: Event) {
    event.preventDefault();
    this.errorMsg.set('');

    await submit(this.loginForm, async () => {
      const { email, password} = this.model();
      try {
        await this.auth.signIn(email, password);
        this.irAlInicio();
      } catch (e: any) {
        this.errorMsg.set(e?.message ?? 'No se pudo iniciar sesión');
      }
    });
  }

}
