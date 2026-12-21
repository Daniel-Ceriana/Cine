import { Component, inject, signal, computed, OnInit } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { form, FormField } from '@angular/forms/signals';
import { ConfirmarSalida, confirmarDescartar } from '../../../../guards/salida-guard';
import { SalaService } from '../../../../services/sala-service';
import { FormatoSala, SalaConFunciones, SalaModelForm } from '../../../../modelos/sala-model';

@Component({
  imports: [FormField, RouterLink],
  selector: 'app-crear-modificar-sala',
  styleUrls: ['../../estilosAdmin/form-admin.css', './crear-modificar.css'],
  templateUrl: './crear-modificar.html',
})
export class CrearModificarSala implements OnInit, ConfirmarSalida {
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private salaService = inject(SalaService);

  readonly formatos: FormatoSala[] = ['2D', '3D', '4D', '5D'];

  errorMsg = signal('');
  cargando = signal(false);
  guardando = signal(false);
  intentoEnvio = signal(false);

  // Todas las salas: para proponer un número libre y avisar si ya está usado
  private salas = signal<SalaConFunciones[]>([]);
  sala = signal<SalaConFunciones | null>(null); // la que se modifica
  esEdicion = computed(() => this.sala() !== null);

  // Cambiar el formato dejaría funciones ya programadas en una sala de otro tipo
  proximas = computed(() => this.sala()?.proximas ?? 0);
  formatoBloqueado = computed(() => this.proximas() > 0);

  private model = signal<SalaModelForm>({ numero: null, nombre: '', formato: '2D', activa: true });
  salaForm = form(this.model);

  // Todo lo que impide guardar, en lenguaje claro
  faltantes = computed<string[]>(() => {
    const m = this.model();
    const nombre = m.nombre.trim().length;
    const faltan: string[] = [];

    if (!Number.isInteger(m.numero) || m.numero! <= 0) faltan.push('Número: un entero mayor a 0');
    else if (this.salas().some((s) => s.numero === m.numero && s.id !== this.sala()?.id)) {
      faltan.push(`Ya existe la sala ${m.numero}: elegí otro número`);
    }
    if (nombre < 2 || nombre > 50) faltan.push('Nombre: entre 2 y 50 caracteres');
    return faltan;
  });

  // Cambios sin guardar: se compara con una "foto" de cuando se abrió la pantalla
  private estado = computed(() => JSON.stringify(this.model()));
  private estadoInicial = signal(this.estado());

  async ngOnInit() {
    this.cargando.set(true);
    try {
      this.salas.set(await this.salaService.getConFunciones());

      const id = this.route.snapshot.queryParamMap.get('id');
      if (id) this.cargarSala(id);
      else this.model.update((m) => ({ ...m, numero: this.primerNumeroLibre() }));
    } catch (e: any) {
      this.errorMsg.set(e?.message ?? 'No se pudo cargar la información');
    } finally {
      this.estadoInicial.set(this.estado());
      this.cargando.set(false);
    }
  }

  private cargarSala(id: string) {
    const sala = this.salas().find((s) => s.id === id);
    if (!sala) throw new Error('La sala no existe');

    this.sala.set(sala);
    this.model.set({ numero: sala.numero, nombre: sala.nombre, formato: sala.formato, activa: sala.activa });
  }

  private primerNumeroLibre(): number {
    const usados = new Set(this.salas().map((s) => s.numero));
    let numero = 1;
    while (usados.has(numero)) numero++;
    return numero;
  }

  // canDeactivate: si hay cambios sin guardar, se pide confirmación antes de salir
  puedeSalir(): boolean {
    return confirmarDescartar(this.estado() !== this.estadoInicial());
  }

  elegirFormato(formato: FormatoSala) {
    this.model.update((m) => ({ ...m, formato }));
  }

  async guardar(event: Event) {
    event.preventDefault();
    this.errorMsg.set('');
    this.intentoEnvio.set(true);
    if (this.faltantes().length > 0 || this.guardando()) return;

    const m = this.model();
    const datos = { ...m, numero: m.numero!, nombre: m.nombre.trim() }; // faltantes ya controló el número
    const sala = this.sala();

    this.guardando.set(true);
    try {
      if (sala) await this.salaService.modificar(sala.id, datos);
      else await this.salaService.crear(datos);

      this.estadoInicial.set(this.estado()); // ya se guardó: salir no es perder cambios
      this.router.navigate(['/admin/salas']);
    } catch (e: any) {
      // 23505 = unique: alguien creó una sala con ese número mientras tanto
      this.errorMsg.set(
        e?.code === '23505' ? 'Ya existe una sala con ese número' : (e?.message ?? 'No se pudo guardar la sala'),
      );
    } finally {
      this.guardando.set(false);
    }
  }
}
