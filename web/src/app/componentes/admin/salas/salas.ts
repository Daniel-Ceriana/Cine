import { Component, inject, signal, OnInit } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MenuCrearVer } from '../generico/menu-crear-ver/menu-crear-ver';
import { SalaService } from '../../../services/sala-service';
import { SalaConFunciones } from '../../../modelos/sala-model';
import { FormatoSalaPipe, EstadoSalaPipe } from '../../../pipes/sala/sala.pipes';

@Component({
  imports: [MenuCrearVer, RouterLink, FormatoSalaPipe, EstadoSalaPipe],
  selector: 'app-salas',
  styleUrl: './salas.css',
  templateUrl: './salas.html',
})
export class Salas implements OnInit {
  private salaService = inject(SalaService);

  salas = signal<SalaConFunciones[]>([]);
  cargando = signal(true);
  errorMsg = signal('');

  async ngOnInit() {
    await this.cargar();
    this.cargando.set(false);
  }

  private async cargar() {
    try {
      this.salas.set(await this.salaService.getConFunciones());
    } catch (e: any) {
      this.errorMsg.set(e?.message ?? 'No se pudieron cargar las salas');
    }
  }

  // Desactivar solo evita que se le asignen funciones nuevas: las que ya tiene siguen a la venta, y hay que avisarlo
  async alternarActiva(sala: SalaConFunciones) {
    if (sala.activa && sala.proximas > 0) {
      const funciones = sala.proximas === 1 ? '1 función' : `${sala.proximas} funciones`;
      const aviso = `La sala ${sala.numero} tiene ${funciones} por venir. Siguen en pie y a la venta, pero no se le van a asignar nuevas.`;
      if (!confirm(`${aviso}\n\n¿Desactivar la sala?`)) return;
    }

    this.errorMsg.set('');
    try {
      await this.salaService.modificar(sala.id, {
        numero: sala.numero,
        nombre: sala.nombre,
        formato: sala.formato,
        activa: !sala.activa,
      });
      await this.cargar();
    } catch (e: any) {
      this.errorMsg.set(e?.message ?? 'No se pudo cambiar el estado de la sala');
    }
  }

  async eliminar(sala: SalaConFunciones) {
    if (!confirm(`¿Eliminar la sala ${sala.numero} (${sala.nombre})?`)) return;

    this.errorMsg.set('');
    try {
      await this.salaService.eliminar(sala.id);
      await this.cargar();
    } catch (e: any) {
      this.errorMsg.set(e?.message ?? 'No se pudo eliminar la sala');
    }
  }
}
