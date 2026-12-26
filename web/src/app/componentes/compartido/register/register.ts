import { Component, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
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
import { Auth } from '../../../services/auth';
import { DemoService } from '../../../services/demo-service';
import { ConfirmarSalida, confirmarDescartar } from '../../../guards/salida-guard';
import { rutaParaVolver } from '../../../utilidades/volver';
import { SelectorFecha } from '../selector-fecha/selector-fecha';

// Los menores pueden registrarse; la restricción de edad de cada película se controla al comprar
const EDAD_MINIMA_REGISTRO = 10;

@Component({
  imports: [FormField, RouterLink, SelectorFecha],
  selector: 'app-register',
  styleUrls: ['./register.css','../stylesCompartidos/forms.css'],
  templateUrl: './register.html',
})
export class Register implements ConfirmarSalida {
  private auth = inject(Auth);
  private router = inject(Router);
  protected demo = inject(DemoService);

  errorMsg = signal('');

  private model = signal({
    nombre: '',
    apellido: '',
    fecha_nacimiento: '',
    email: '',
    password: '',
    confirmPassword: '',
  });

  registerForm = form(this.model, (p) => {
    // Nombre y apellido
    required(p.nombre, { message: 'El nombre es obligatorio' });
    minLength(p.nombre, 2, { message: 'Mínimo 2 caracteres' });
    maxLength(p.nombre, 50, { message: 'Máximo 50 caracteres' });
    pattern(p.nombre, /^[\p{L}\s'-]+$/u, { message: 'Solo letras' });

    required(p.apellido, { message: 'El apellido es obligatorio' });
    minLength(p.apellido, 2, { message: 'Mínimo 2 caracteres' });
    maxLength(p.apellido, 50, { message: 'Máximo 50 caracteres' });
    pattern(p.apellido, /^[\p{L}\s'-]+$/u, { message: 'Solo letras' });

    // Fecha de nacimiento: obligatoria, no futura, con la edad mínima
    required(p.fecha_nacimiento, { message: 'La fecha de nacimiento es obligatoria' });
    validate(p.fecha_nacimiento, ({ value }) => {
      const v = value();
      if (!v) return null; // ya lo cubre required
      const nacimiento = new Date(v);
      const hoy = new Date();
      if (nacimiento > hoy) {
        return { kind: 'futura', message: 'La fecha no puede ser futura' };
      }
      const limite = new Date(hoy.getFullYear() - EDAD_MINIMA_REGISTRO, hoy.getMonth(), hoy.getDate());
      if (nacimiento > limite) {
        return { kind: 'menor', message: `Tenés que tener al menos ${EDAD_MINIMA_REGISTRO} años para registrarte` };
      }
      return null;
    });

    // Credenciales
    required(p.email, { message: 'El email es obligatorio' });
    email(p.email, { message: 'El email no es válido' });

    required(p.password, { message: 'La contraseña es obligatoria' });
    minLength(p.password, 8, { message: 'Mínimo 8 caracteres' });
    maxLength(p.password, 128, { message: 'Máximo 128 caracteres' });

    // Validación entre campos: repetir contraseña
    required(p.confirmPassword, { message: 'Repetí la contraseña' });
    validate(p.confirmPassword, ({ value, valueOf }) =>
      value() && value() !== valueOf(p.password)
        ? { kind: 'mismatch', message: 'Las contraseñas no coinciden' }
        : null,
    );
  });

  // canDeactivate: si el formulario tiene cambios sin guardar, se pide confirmación antes de salir
  puedeSalir(): boolean {
    return confirmarDescartar(this.registerForm().dirty());
  }

  async onSubmit(event: Event) {
    event.preventDefault();
    this.errorMsg.set('');

    await submit(this.registerForm, async () => {
      const { confirmPassword, ...datos } = this.model();

      try {
        await this.auth.signUp(datos);
        this.registerForm().reset(); // ya se envió: salir no es perder cambios
        this.router.navigateByUrl(rutaParaVolver(this.router) ?? '/home'); // la cuenta queda con la sesión iniciada
      } catch (e: any) {
        this.errorMsg.set(e?.message ?? 'No se pudo crear la cuenta');
      }
    });
  }
}