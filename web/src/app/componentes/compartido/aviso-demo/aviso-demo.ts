import { Component, computed, inject } from '@angular/core';
import { DemoService } from '../../../services/demo-service';
import { formatearHora } from '../../../utilidades/fechas-ar';

// Cartel de la demo pública: avisa que lo que se cambie es temporal y hasta cuándo dura. Si la demo se reinicia mientras alguien
// la usa, muestra otro aviso: lo que esa persona tiene en pantalla ya no existe.
@Component({
  selector: 'app-aviso-demo',
  styleUrls: ['../aviso-version/aviso-version.css', './aviso-demo.css'],
  templateUrl: './aviso-demo.html',
})
export class AvisoDemo {
  protected demo = inject(DemoService);

  // El próximo reinicio nunca está a más de un día: con la hora alcanza
  protected hora = computed(() => {
    const proximo = this.demo.estado()?.proximo_reinicio;
    return this.demo.activa() && proximo ? formatearHora(proximo) : null;
  });

  constructor() {
    void this.demo.cargar();
  }

  // Al inicio y no a la misma pantalla: la función o la compra que estaba mirando puede no existir más
  protected volverAEmpezar(): void {
    document.location.assign('/');
  }
}
