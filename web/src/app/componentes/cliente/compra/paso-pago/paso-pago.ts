import { Component, computed, inject, input, output, signal } from '@angular/core';
import { form, FormField } from '@angular/forms/signals';
import { PesosPipe } from '../../../../pipes/comunes/pesos.pipe';
import { PuntosPipe } from '../../../../pipes/puntos/puntos.pipes';
import { Auth } from '../../../../services/auth';
import { CompraEnCurso } from '../../../../services/compra-en-curso';
import { contar, listar } from '../../../../utilidades/compra';

// Una unidad que se puede pagar en dinero o con puntos: una entrada, una gaseosa...
interface Unidad {
  clave: string;
  nombre: string;
  precio: number;
  puntos: number;
}

const ENTRADA = 'entrada';

// El último paso: con qué se paga (puntos, crédito) y a nombre de quién va la entrada
@Component({
  selector: 'app-paso-pago',
  imports: [FormField, PesosPipe, PuntosPipe],
  styleUrl: './paso-pago.css',
  templateUrl: './paso-pago.html',
})
export class PasoPago {
  readonly compra = inject(CompraEnCurso);
  private auth = inject(Auth);

  restriccion = input(0);
  cuenta = output<'/login' | '/register'>(); // quiere iniciar sesión o crearse una cuenta

  perfil = this.auth.perfil;
  conCuenta = computed(() => this.compra.reserva()?.con_cuenta ?? false);
  datosForm = form(this.compra.datos); // el mismo modelo que guarda CompraEnCurso: lo escrito no se pierde al recargar

  elegirAMano = signal(false); // está abierta la lista "Elegir qué pago con puntos"

  // ---------------------------------------------------------------- puntos

  // Lo que se cubriría con "Usar mis puntos" ('' = no alcanzan para nada)
  sugerencia = computed(() => {
    const c = this.compra.calculo();
    const s = c?.sugerencia_puntos;
    if (!c || !s) return '';
    const nombre = (id: string) => c.productos.find((p) => p.producto_id === id)?.nombre ?? '';
    return listar(s.entradas, s.productos.map((p) => ({ nombre: nombre(p.producto_id), cantidad: p.cantidad })));
  });
  usaPuntos = computed(() => this.compra.eleccion().usar_puntos && this.sugerencia() !== '');

  textoPuntos = computed(() => {
    const c = this.compra.calculo();
    const saldo = c?.saldo?.puntos ?? 0;
    if (!c || !this.sugerencia()) return `Tenés ${contar(saldo, 'punto')}: no alcanzan para nada de esta compra`;
    if (!this.usaPuntos()) return `Tenés ${contar(saldo, 'punto')}. Podés pagar ${this.sugerencia()} de tu compra`;
    if (c.puntos_usados === 0) return 'No elegiste nada para pagar con puntos.';
    const cubierto = listar(c.entradas_con_puntos, c.productos.map((p) => ({ nombre: p.nombre, cantidad: p.con_puntos })));
    return `Pagás con ${contar(c.puntos_usados, 'punto')}: ${cubierto}. Te quedan ${(saldo - c.puntos_usados).toLocaleString('es-AR')}.`;
  });

  // Prender el interruptor deja que elija la API (la combinación que deja el total más bajo)
  alternarPuntos() {
    this.elegirAMano.set(false);
    this.compra.elegir({ usar_puntos: !this.usaPuntos(), puntos_a_mano: null });
  }

  // Todo lo que se puede pagar de las dos formas, de a una unidad
  unidades = computed<Unidad[]>(() => {
    const c = this.compra.calculo();
    if (!c) return [];
    const repetir = (cantidad: number, id: string, nombre: string, precio: number, puntos: number | null): Unidad[] =>
      puntos === null
        ? []
        : Array.from({ length: cantidad }, (_, i) => ({
            clave: `${id}:${i}`,
            nombre: cantidad > 1 ? `${nombre} (${i + 1} de ${cantidad})` : nombre,
            precio,
            puntos,
          }));
    const pagas = this.compra.butacas().length - c.entradas_gratis;
    return [
      ...repetir(pagas, ENTRADA, 'Entrada', c.precio_entrada, c.costo_entrada_puntos),
      ...c.productos.flatMap((p) => repetir(p.cantidad, p.producto_id, p.nombre, p.precio, p.costo_puntos)),
    ];
  });

  // Lo que solo va en dinero, para que no parezca que falta
  soloDinero = computed(() => {
    const c = this.compra.calculo();
    if (!c) return [];
    return [
      ...(c.recargo_vip > 0 ? [{ nombre: 'Recargo VIP', importe: c.recargo_vip }] : []),
      ...c.combos.map((i) => ({ nombre: `${i.cantidad} × ${i.nombre}`, importe: i.cantidad * i.precio })),
      ...c.productos
        .filter((p) => p.costo_puntos === null)
        .map((p) => ({ nombre: `${p.cantidad} × ${p.nombre}`, importe: p.cantidad * p.precio })),
    ];
  });

  // Cuáles tocó el cliente. A la API solo le importa cuántas de cada cosa: esto es para que se marque la que se tocó
  private tocadas = signal<string[]>([]);

  conPuntos = computed<ReadonlySet<string>>(() => {
    const c = this.compra.calculo();
    const aMano = this.compra.eleccion().puntos_a_mano;
    const cuantas = (id: string): number => {
      if (id === ENTRADA) return aMano?.entradas ?? c?.entradas_con_puntos ?? 0;
      if (aMano) return aMano.productos.find((p) => p.producto_id === id)?.cantidad ?? 0;
      return c?.productos.find((p) => p.producto_id === id)?.con_puntos ?? 0;
    };
    return new Set(
      [ENTRADA, ...(c?.productos ?? []).map((p) => p.producto_id)].flatMap((id) => {
        const claves = this.unidades().map((u) => u.clave).filter((clave) => idDe(clave) === id);
        const tocadas = claves.filter((clave) => this.tocadas().includes(clave));
        return tocadas.length === cuantas(id) ? tocadas : claves.slice(0, cuantas(id));
      }),
    );
  });

  puntosLibres = computed(() => {
    const usados = this.unidades().reduce((suma, u) => suma + (this.conPuntos().has(u.clave) ? u.puntos : 0), 0);
    return (this.compra.calculo()?.saldo?.puntos ?? 0) - usados;
  });

  pagarCon(unidad: Unidad, forma: 'puntos' | 'dinero') {
    const claves = [...this.conPuntos()].filter((c) => c !== unidad.clave);
    if (forma === 'puntos') claves.push(unidad.clave);
    this.tocadas.set(claves);

    const cuantas = new Map<string, number>();
    for (const clave of claves) cuantas.set(idDe(clave), (cuantas.get(idDe(clave)) ?? 0) + 1);
    const { [ENTRADA]: entradas = 0, ...productos } = Object.fromEntries(cuantas);
    this.compra.elegir({
      puntos_a_mano: {
        entradas,
        productos: Object.entries(productos).map(([producto_id, cantidad]) => ({ producto_id, cantidad })),
      },
    });
  }

  // ---------------------------------------------------------------- crédito

  saldoCredito = computed(() => this.compra.calculo()?.saldo?.credito ?? 0);

  alternarCredito() {
    this.compra.elegir({ usar_credito: !this.compra.eleccion().usar_credito });
  }
}

// 'entrada:0' -> 'entrada'
const idDe = (clave: string): string => clave.slice(0, clave.lastIndexOf(':'));
