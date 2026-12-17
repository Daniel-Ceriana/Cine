import { Component, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive } from '@angular/router';
import { filter } from 'rxjs';
import { NavService } from '../../../services/nav-service';

@Component({
  imports: [RouterLink, RouterLinkActive],
  selector: 'app-nav',
  styleUrl: './nav.css',
  templateUrl: './nav.html',
  // Escape cierra el menú del celular, esté donde esté el foco
  host: { '(document:keydown.escape)': 'cerrar()' },
})
export class Nav {

  navService = inject(NavService);

  // Menú del celular (en escritorio los enlaces se ven siempre y esto no se usa)
  abierto = signal(false);

  constructor() {
    // Al cambiar de pantalla (con un enlace o con "atrás" del navegador) el menú se cierra
    inject(Router).events
      .pipe(filter((e) => e instanceof NavigationEnd), takeUntilDestroyed())
      .subscribe(() => this.cerrar());
  }

  alternar() {
    this.abierto.update((a) => !a);
  }

  // También se llama al tocar un enlace: si es la pantalla en la que ya estás no hay navegación, pero el menú se cierra igual
  cerrar() {
    this.abierto.set(false);
  }
}
