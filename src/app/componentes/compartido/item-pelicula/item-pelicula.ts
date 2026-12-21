import { Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { PeliculaModel } from '../../../modelos/pelicula-model';
import { RestriccionEdadPipe } from '../../../pipes/pelicula/restriccion-edad.pipe';
import { DuracionPipe } from '../../../pipes/comunes/duracion.pipe';
import { PuntuacionPipe } from '../../../pipes/pelicula/puntuacion.pipe';
import { PuntuacionPelicula } from '../../../modelos/resenia-model';

@Component({
  selector: 'app-item-pelicula',
  standalone: true,
  imports: [RouterLink, RestriccionEdadPipe, DuracionPipe, PuntuacionPipe],
  templateUrl: './item-pelicula.html',
  styleUrl: './item-pelicula.css',
})
export class ItemPelicula {
  pelicula = input.required<PeliculaModel>();
  // lo calcula el listado: alguna función de la película está hoy en preventa
  enPreventa = input<boolean>(false);
  // promedio y cantidad de reseñas (null = todavía sin reseñas); lo busca el listado
  puntuacion = input<PuntuacionPelicula | null>(null);
}
