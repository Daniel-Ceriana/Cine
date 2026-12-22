import { Component, inject, OnInit, signal } from '@angular/core';
import { ListadoPeliculas } from '../../compartido/listado-peliculas/listado-peliculas';
import { MasVendidas } from '../mas-vendidas/mas-vendidas';
import { PeliculaService } from '../../../services/peliculas-service';
import { FuncionService } from '../../../services/funcion-service';
import { AlertaService } from '../../../services/alerta-service';
import { Proximamente } from '../proximamente/proximamente';
import { PeliculaConGeneros } from '../../../modelos/pelicula-model';
import { PuntuacionPelicula } from '../../../modelos/resenia-model';
import { ReseniaService } from '../../../services/resenia-service';

// Días que cuenta el ranking de más vendidas
const DIAS_RANKING = 30;

@Component({
  imports: [ListadoPeliculas, MasVendidas, Proximamente],
  selector: 'app-home-cliente',
  templateUrl: './home-cliente.html',
})
export class HomeCliente implements OnInit {
  private peliculasService = inject(PeliculaService);
  private funcionService = inject(FuncionService);
  private alertaService = inject(AlertaService);
  private reseniaService = inject(ReseniaService);

  masVendidas = signal<PeliculaConGeneros[]>([]);
  enPreventa = signal<Set<string>>(new Set());
  puntuaciones = signal<Map<string, PuntuacionPelicula>>(new Map());
  readonly dias = DIAS_RANKING;

  async ngOnInit() {
    // Si abrió la venta de una película con alerta, se genera el aviso (se ve en Mi perfil)
    this.alertaService.revisar().catch(() => {});

    try {
      const [masVendidas, enPreventa, puntuaciones] = await Promise.all([
        this.peliculasService.getMasVendidas(DIAS_RANKING, 3),
        this.funcionService.getPeliculasEnPreventa(),
        this.reseniaService.getPuntuaciones().catch(() => new Map<string, PuntuacionPelicula>()), // sin estrellas igual se ve
      ]);
      this.masVendidas.set(masVendidas);
      this.enPreventa.set(enPreventa);
      this.puntuaciones.set(puntuaciones);
    } catch {
      // el ranking es un extra: si falla, se ve igual el listado completo
    }
  }
}
