import { Service, computed, signal } from '@angular/core';

// Un pedido normal tarda mucho menos que esto; si se pasa, lo más probable es que el servidor estuviera dormido
const ESPERA_MS = 3000;

// Sabe si hay pedidos a la API que están tardando. El plan gratis de Render apaga el servidor después de un rato sin uso, y
// el primer pedido espera a que vuelva a arrancar.
@Service()
export class ServidorService {
  private demorados = signal(0);
  readonly despertando = computed(() => this.demorados() > 0);

  // Se llama al empezar un pedido y devuelve la función que hay que llamar cuando termina
  seguir(): () => void {
    let demorado = false;
    const reloj = setTimeout(() => {
      demorado = true;
      this.demorados.update((n) => n + 1);
    }, ESPERA_MS);

    return () => {
      clearTimeout(reloj);
      if (demorado) this.demorados.update((n) => n - 1);
    };
  }
}
