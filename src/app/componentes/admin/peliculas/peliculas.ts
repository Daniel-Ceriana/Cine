import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { form, FormField } from '@angular/forms/signals';
import { MenuCrearVer } from '../generico/menu-crear-ver/menu-crear-ver';
import { PeliculaService } from '../../../services/peliculas-service';
import { FuncionService } from '../../../services/funcion-service';
import { Genero, PeliculaConGeneros } from '../../../modelos/pelicula-model';
import { EstadoPelicula, ESTADOS_PELICULA, estadoPelicula } from '../../../utilidades/estado-pelicula';
import { FiltrarPipe } from '../../../pipes/comunes/filtrar.pipe';
import { DuracionPipe } from '../../../pipes/comunes/duracion.pipe';
import { FechaNumericaPipe } from '../../../pipes/comunes/fecha-numerica.pipe';

// Todas las películas, también las inactivas, con su estado a la vista
@Component({
  imports: [MenuCrearVer, FormField, RouterLink, FiltrarPipe, DuracionPipe, FechaNumericaPipe],
  selector: 'app-peliculas',
  styleUrls: ['../estilosAdmin/filtros-admin.css', '../estilosAdmin/grilla-peliculas.css', './peliculas.css'],
  templateUrl: './peliculas.html',
})
export class Peliculas implements OnInit {
  private peliculasService = inject(PeliculaService);
  private funcionService = inject(FuncionService);

  readonly estados = ESTADOS_PELICULA;

  private todas = signal<PeliculaConGeneros[]>([]);
  private conFunciones = signal<Set<string>>(new Set()); // ids de las que tienen alguna función por venir
  generos = signal<Genero[]>([]);
  cargando = signal(false);
  errorMsg = signal('');

  private filtrosModel = signal({ nombre: '', genero: '', estado: '' });
  filtrosForm = form(this.filtrosModel);

  // Cada película con su estado: es lo que se muestra y por lo que se filtra (con el pipe, en la plantilla)
  peliculas = computed<(PeliculaConGeneros & { estado: EstadoPelicula })[]>(() =>
    this.todas().map((p) => ({ ...p, estado: estadoPelicula(p, this.conFunciones().has(p.id)) })),
  );

  async ngOnInit() {
    this.cargando.set(true);
    try {
      const [peliculas, generos, oferta] = await Promise.all([
        this.peliculasService.getAll(),
        this.peliculasService.getGeneros(),
        this.funcionService.getOfertaPorPelicula(),
      ]);
      this.conFunciones.set(new Set(oferta.keys()));
      this.generos.set(generos);
      this.todas.set(peliculas);
    } catch (e: any) {
      this.errorMsg.set(e?.message ?? 'No se pudieron cargar las películas');
    } finally {
      this.cargando.set(false);
    }
  }
}
