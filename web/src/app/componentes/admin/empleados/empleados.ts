import { Component, inject, signal, OnInit } from '@angular/core';
import { form, FormField } from '@angular/forms/signals';
import { EmpleadoService, CuentaPersonal } from '../../../services/empleado-service';
import { Auth } from '../../../services/auth';
import { Rol } from '../../../modelos/user-model';
import { ETIQUETA_ROL } from '../../../pipes/usuario/rol-usuario.pipe';

// Los roles que dan acceso al personal, en el orden en que se muestran
const ROLES_PERSONAL: Rol[] = ['empleado_entradas', 'empleado_candy', 'admin'];

// El admin da, cambia o quita el rol de personal a cuentas que ya están registradas.
// Las cuentas del personal se crean como cualquier otra (registro) y acá se les da el rol.
@Component({
  imports: [FormField],
  selector: 'app-empleados',
  styleUrls: ['../estilosAdmin/filtros-admin.css', '../estilosAdmin/lista-admin.css', './empleados.css'],
  templateUrl: './empleados.html',
})
export class Empleados implements OnInit {
  private empleadoService = inject(EmpleadoService);
  private auth = inject(Auth);

  readonly roles = ROLES_PERSONAL.map((valor) => ({ valor, etiqueta: ETIQUETA_ROL[valor] }));

  personal = signal<CuentaPersonal[]>([]);
  encontrada = signal<CuentaPersonal | null>(null); // la cuenta de un cliente a la que se le va a dar un rol
  rolElegido = signal<Rol>('empleado_entradas');
  cargando = signal(false);
  buscando = signal(false);
  guardando = signal(false);
  errorMsg = signal('');
  okMsg = signal('');

  private model = signal({ email: '' });
  busquedaForm = form(this.model);

  async ngOnInit() {
    this.cargando.set(true);
    try {
      this.personal.set(await this.empleadoService.getPersonal());
    } catch (e: any) {
      this.errorMsg.set(e?.message ?? 'No se pudo cargar el personal');
    } finally {
      this.cargando.set(false);
    }
  }

  // Nadie se cambia el rol a sí mismo: podría quedarse sin acceso por error
  esPropia(cuenta: CuentaPersonal): boolean {
    return cuenta.id === this.auth.perfil()?.id;
  }

  // ---- Sumar a alguien ----
  async buscar(event: Event) {
    event.preventDefault();
    this.errorMsg.set('');
    this.okMsg.set('');
    this.encontrada.set(null);

    const email = this.model().email.trim();
    if (!email) {
      this.errorMsg.set('Ingresá el email de la cuenta');
      return;
    }

    this.buscando.set(true);
    try {
      const cuenta = await this.empleadoService.buscarPorEmail(email);
      if (!cuenta) {
        this.errorMsg.set('No hay ninguna cuenta con ese email. La persona tiene que registrarse primero.');
      } else if (cuenta.rol !== 'cliente') {
        this.errorMsg.set(`${cuenta.nombre} ${cuenta.apellido} ya es parte del personal: cambiá su rol en la lista.`);
      } else {
        this.rolElegido.set('empleado_entradas');
        this.encontrada.set(cuenta);
      }
    } catch (e: any) {
      this.errorMsg.set(e?.message ?? 'No se pudo buscar la cuenta');
    } finally {
      this.buscando.set(false);
    }
  }

  async sumar(cuenta: CuentaPersonal) {
    const rol = this.rolElegido();
    if (rol === 'admin' && !confirm(this.pregunta(cuenta, rol))) return;
    if (await this.asignar(cuenta, rol)) this.cerrarBusqueda();
  }

  cerrarBusqueda() {
    this.encontrada.set(null);
    this.model.set({ email: '' });
  }

  // ---- Cambiar o quitar el rol, desde la lista ----
  async cambiarRol(cuenta: CuentaPersonal, desplegable: HTMLSelectElement) {
    const rol = desplegable.value as Rol;
    const guardado = confirm(this.pregunta(cuenta, rol)) && (await this.asignar(cuenta, rol));
    if (!guardado) desplegable.value = cuenta.rol; // el desplegable vuelve a mostrar el rol que tiene
  }

  private pregunta(cuenta: CuentaPersonal, rol: Rol): string {
    const nombre = `${cuenta.nombre} ${cuenta.apellido}`;
    if (rol === 'cliente') return `¿Quitarle el acceso de personal a ${nombre}? Su cuenta sigue existiendo, como cliente.`;
    if (rol === 'admin') return `¿Hacer administrador a ${nombre}? Va a poder cambiar todo, incluso los roles de los demás.`;
    return `¿Cambiar el rol de ${nombre} a ${ETIQUETA_ROL[rol]}?`;
  }

  // Devuelve si se pudo guardar
  private async asignar(cuenta: CuentaPersonal, rol: Rol): Promise<boolean> {
    this.errorMsg.set('');
    this.okMsg.set('');
    this.guardando.set(true);
    try {
      await this.empleadoService.cambiarRol(cuenta.id, rol);
      this.personal.update((lista) => {
        const otros = lista.filter((p) => p.id !== cuenta.id);
        if (rol === 'cliente') return otros;
        return [...otros, { ...cuenta, rol }].sort((a, b) => a.apellido.localeCompare(b.apellido, 'es'));
      });
      this.okMsg.set(`${cuenta.nombre} ${cuenta.apellido} ahora es: ${ETIQUETA_ROL[rol]}.`);
      return true;
    } catch (e: any) {
      this.errorMsg.set(e?.message ?? 'No se pudo cambiar el rol');
      return false;
    } finally {
      this.guardando.set(false);
    }
  }
}
