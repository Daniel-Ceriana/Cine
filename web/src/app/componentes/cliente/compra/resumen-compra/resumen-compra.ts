import { Component, computed, input } from '@angular/core';
import { CalculoCompra } from '../../../../modelos/compra-model';
import { PesosPipe } from '../../../../pipes/comunes/pesos.pipe';
import { PuntosPipe } from '../../../../pipes/puntos/puntos.pipes';
import { contar, listar } from '../../../../utilidades/compra';

// "Tu compra": cada renglón de la cuenta que hizo la API. Acá no se calcula ningún importe.
@Component({
  selector: 'app-resumen-compra',
  imports: [PesosPipe, PuntosPipe],
  styleUrl: './resumen-compra.css',
  templateUrl: './resumen-compra.html',
})
export class ResumenCompra {
  calculo = input.required<CalculoCompra | null>();
  butacas = input.required<string[]>();
  preventa = input(false);
  enPago = input(false);

  readonly contar = contar;

  // Primero cuánto vale la compra; después, con qué se paga
  hayFormasDePago = computed(() => {
    const c = this.calculo();
    return c !== null && c.puntos_usados + c.descuento_cupon + c.credito_usado > 0;
  });
  cubierto = computed(() => {
    const c = this.calculo();
    return c ? listar(c.entradas_con_puntos, c.productos.map((p) => ({ nombre: p.nombre, cantidad: p.con_puntos }))) : '';
  });
}
