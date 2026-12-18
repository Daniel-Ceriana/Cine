import { Component, computed, input, model, signal } from '@angular/core';
import { DiaArPipe } from '../../../pipes/comunes/fechas-ar.pipes';
import { diaSemana, fechaDesdeISO, hoyAr, lunesDe, sumarDias } from '../../../utilidades/fechas-ar';

// De lunes a domingo, en el orden de las columnas. `valor` es el de Date.getDay() (domingo = 0)
const COLUMNAS = [
  { valor: 1, corto: 'lun', plural: 'lunes' },
  { valor: 2, corto: 'mar', plural: 'martes' },
  { valor: 3, corto: 'mié', plural: 'miércoles' },
  { valor: 4, corto: 'jue', plural: 'jueves' },
  { valor: 5, corto: 'vie', plural: 'viernes' },
  { valor: 6, corto: 'sáb', plural: 'sábados' },
  { valor: 0, corto: 'dom', plural: 'domingos' },
];

// Calendario para marcar días: se ve un mes a la vez y los días elegidos se conservan al cambiar de mes.
// Las fechas son textos 'YYYY-MM-DD', que se comparan y ordenan como texto.
@Component({
  imports: [DiaArPipe],
  selector: 'app-calendario-dias',
  styleUrl: './calendario-dias.css',
  templateUrl: './calendario-dias.html',
})
export class CalendarioDias {
  elegidas = model<string[]>([]);
  minima = input(hoyAr()); // los días anteriores no se pueden marcar
  multiple = input(true); // false: elegir un día reemplaza al anterior

  protected readonly columnas = COLUMNAS;

  // Primer día del mes que se ve. Hasta que se toca algo: el mes del primer día elegido o el de la fecha mínima
  private mesElegido = signal<string | null>(null);
  protected mes = computed(() => {
    const minimo = primerDia(this.minima());
    const mes = this.mesElegido() ?? primerDia(this.elegidas()[0] ?? this.minima());
    return mes > minimo ? mes : minimo;
  });

  protected titulo = computed(() =>
    new Intl.DateTimeFormat('es-AR', { month: 'long', year: 'numeric' }).format(fechaDesdeISO(this.mes())),
  );
  protected hayAnterior = computed(() => this.mes() > primerDia(this.minima()));

  // Días del mes, y los casilleros vacíos que van antes del 1 (si cae miércoles, dos)
  protected dias = computed(() => {
    const dias: string[] = [];
    for (let d = this.mes(); d.slice(0, 7) === this.mes().slice(0, 7); d = sumarDias(d, 1)) dias.push(d);
    return dias;
  });
  protected vacios = computed(() => {
    const vacios: string[] = [];
    for (let d = lunesDe(this.mes()); d < this.mes(); d = sumarDias(d, 1)) vacios.push(d);
    return vacios;
  });

  protected numero(dia: string): number {
    return Number(dia.slice(8));
  }

  protected cambiarMes(meses: 1 | -1) {
    // el día siguiente al último del mes, o el anterior al primero
    const vecino = meses === 1 ? sumarDias(this.dias().at(-1)!, 1) : sumarDias(this.mes(), -1);
    this.mesElegido.set(primerDia(vecino));
  }

  protected alternar(dia: string) {
    this.mesElegido.set(this.mes()); // que destildar un día no cambie el mes que se está viendo
    const actuales = this.elegidas();
    if (!this.multiple()) this.elegidas.set([dia]);
    else if (actuales.includes(dia)) this.elegidas.set(actuales.filter((d) => d !== dia));
    else this.elegidas.set([...actuales, dia].sort());
  }

  // Tocar "vie" marca todos los viernes del mes que se ve; si ya estaban todos, los desmarca
  protected alternarColumna(valor: number) {
    this.mesElegido.set(this.mes());
    const columna = this.dias().filter((d) => diaSemana(d) === valor && d >= this.minima());
    const actuales = this.elegidas();
    const faltan = columna.filter((d) => !actuales.includes(d));
    this.elegidas.set(
      faltan.length > 0 ? [...actuales, ...faltan].sort() : actuales.filter((d) => !columna.includes(d)),
    );
  }
}

// '2026-12-18' -> '2026-12-01'
function primerDia(fecha: string): string {
  return `${fecha.slice(0, 7)}-01`;
}
