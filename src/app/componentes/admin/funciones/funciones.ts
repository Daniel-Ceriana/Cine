import { Component, inject, signal, computed, OnInit } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { form, FormField } from '@angular/forms/signals';
import { MenuCrearVer } from '../generico/menu-crear-ver/menu-crear-ver';
import { FuncionService } from '../../../services/funcion-service';
import { FuncionConRelaciones } from '../../../modelos/funcion-model';
import { FiltrarPipe } from '../../../pipes/comunes/filtrar.pipe';

interface PeliculaConFunciones {
  id: string;
  nombre: string;
  imagen_url: string;
}

// Primer paso para administrar funciones: elegir la película. Sus días y horarios se ven en FuncionesPelicula.
@Component({
  imports: [MenuCrearVer, FormField, RouterLink, FiltrarPipe],
  selector: 'app-funciones',
  styleUrls: ['../estilosAdmin/filtros-admin.css', '../estilosAdmin/grilla-peliculas.css'],
  templateUrl: './funciones.html',
})
export class Funciones implements OnInit {
  private funcionService = inject(FuncionService);
  private route = inject(ActivatedRoute);

  private funciones = signal<FuncionConRelaciones[]>([]);
  cargando = signal(false);
  errorMsg = signal('');

  // "Incluir pasadas" viaja en la URL (?pasadas=1) para no perderse al ir a una película y volver
  private filtrosModel = signal({
    nombre: '',
    incluirPasadas: this.route.snapshot.queryParamMap.has('pasadas'),
  });
  filtrosForm = form(this.filtrosModel);

  // Las películas que tienen alguna función activa por venir (o también pasada, si se pide), sin repetir
  peliculas = computed<PeliculaConFunciones[]>(() => {
    const ahora = Date.now();
    const incluirPasadas = this.filtrosModel().incluirPasadas;
    const mapa = new Map<string, PeliculaConFunciones>();

    for (const f of this.funciones()) {
      if (!f.activa || (!incluirPasadas && new Date(f.inicio).getTime() < ahora)) continue;
      mapa.set(f.pelicula_id, { id: f.pelicula_id, nombre: f.peliculas.nombre, imagen_url: f.peliculas.imagen_url });
    }
    return [...mapa.values()].sort((a, b) => a.nombre.localeCompare(b.nombre));
  });

  async ngOnInit() {
    this.cargando.set(true);
    try {
      this.funciones.set(await this.funcionService.getAll());
    } catch (e: any) {
      this.errorMsg.set(e?.message ?? 'No se pudieron cargar las funciones');
    } finally {
      this.cargando.set(false);
    }
  }
}
