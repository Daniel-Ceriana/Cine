import type { BubbleDataPoint, Chart, ChartConfiguration, Plugin } from 'chart.js';
import { FilaRanking } from '../modelos/ranking-model';
import { BarraVentas, DIAS_SEMANA, PuntoOcupacion, PuntoVentas, textoPorcentaje } from './graficos-datos';

// Cómo se dibuja cada gráfico con Chart.js. Cada función recibe los datos y devuelve otra que, con los colores del tema,
// arma la configuración (los colores se leen recién cuando el gráfico está en pantalla).

export interface TemaGrafico {
  tinta: string;
  borde: string;
  superficie: string;
  bordo: string;
  rojo: string;
}
export type ArmarGrafico = (tema: TemaGrafico) => ChartConfiguration;

// Estos dos no son del tema: el azul se distingue del rojo también con daltonismo, y el gris queda en segundo plano
const AZUL = '#0F7E9E';
const GRIS = '#A3937C';

const ANCHO_BARRA = 24;
const esAngosto = (grafico: Chart) => grafico.width < 500;

const pesos = (n: number) => `$ ${n.toLocaleString('es-AR', { maximumFractionDigits: 2 })}`;

// Para los ejes: 250000 -> '$ 250 mil'   ·   1500000 -> '$ 1,5 M'
function pesosCortos(n: number): string {
  const corto = (x: number) => x.toLocaleString('es-AR', { maximumFractionDigits: 1 });
  if (n >= 1_000_000) return `$ ${corto(n / 1_000_000)} M`;
  if (n >= 1_000) return `$ ${corto(n / 1_000)} mil`;
  return `$ ${corto(n)}`;
}

// Escribe la cantidad al final de cada barra horizontal
const numeroEnLaBarra = (color: string): Plugin => ({
  id: 'numeroEnLaBarra',
  afterDatasetsDraw(grafico) {
    const { ctx } = grafico;
    ctx.save();
    ctx.font = '600 14px Inter, sans-serif';
    ctx.fillStyle = color;
    ctx.textBaseline = 'middle';
    grafico.getDatasetMeta(0).data.forEach((barra, i) => {
      ctx.fillText(Number(grafico.data.datasets[0].data[i]).toLocaleString('es-AR'), barra.x + 8, barra.y);
    });
    ctx.restore();
  },
});

// Deja aire entre la leyenda y el gráfico (Chart.js no tiene una opción para eso)
const aireEnLaLeyenda: Plugin = {
  id: 'aireEnLaLeyenda',
  beforeInit(grafico) {
    const leyenda = grafico.legend!;
    const ajustar = leyenda.fit;
    leyenda.fit = function () {
      ajustar.call(this);
      this.height += 12;
    };
  },
};

const leyenda = (tema: TemaGrafico) =>
  ({ position: 'top', align: 'start', labels: { boxWidth: 12, boxHeight: 12, color: tema.tinta } }) as const;

const ejePesos = (tema: TemaGrafico) => ({
  beginAtZero: true,
  grid: { color: tema.borde },
  border: { display: false },
  ticks: { color: tema.tinta, maxTicksLimit: 5, callback: (v: number | string) => pesosCortos(Number(v)) },
});

// ---- Ranking: barras horizontales, de mayor a menor ----
export function graficoRanking(filas: FilaRanking[], unidad: string): ArmarGrafico {
  return (tema) => ({
    type: 'bar',
    data: {
      labels: filas.map((f) => f.nombre),
      datasets: [
        {
          data: filas.map((f) => f.cantidad),
          backgroundColor: tema.bordo,
          borderRadius: 4,
          maxBarThickness: ANCHO_BARRA,
        },
      ],
    },
    options: {
      indexAxis: 'y', // horizontales: los nombres largos entran mejor
      layout: { padding: { right: 48 } }, // lugar para el número
      plugins: { legend: { display: false }, tooltip: { callbacks: { label: (c) => `${c.formattedValue} ${unidad}` } } },
      scales: {
        x: { display: false, beginAtZero: true },
        y: {
          grid: { display: false },
          ticks: {
            color: tema.tinta,
            // Un nombre largo se corta; completo se ve al tocar la barra
            callback(_valor, i) {
              const nombre = filas[i]?.nombre ?? '';
              const maximo = esAngosto(this.chart) ? 16 : 26;
              return nombre.length > maximo ? `${nombre.slice(0, maximo - 1).trimEnd()}…` : nombre;
            },
          },
        },
      },
    },
    plugins: [numeroEnLaBarra(tema.tinta)],
  });
}

// ---- Ventas por día: el período elegido contra el anterior ----
export function graficoVentas(puntos: PuntoVentas[], nombre: string, nombreAnterior: string): ArmarGrafico {
  const linea = (color: string, valores: (number | null)[]) => ({
    data: valores,
    borderColor: color,
    backgroundColor: color,
    borderWidth: 2,
    // Con un solo día no hay línea que dibujar (el primero del mes, por ejemplo): se marca con un punto
    pointRadius: valores.filter((v) => v !== null).length === 1 ? 4 : 0,
    pointHoverRadius: 5,
  });

  return (tema) => ({
    type: 'line',
    data: {
      labels: puntos.map((p) => p.etiqueta),
      datasets: [
        { label: nombre, ...linea(tema.rojo, puntos.map((p) => p.actual)) },
        { label: nombreAnterior, ...linea(GRIS, puntos.map((p) => p.anterior)) },
      ],
    },
    options: {
      interaction: { mode: 'index', intersect: false }, // al pasar por un día se ven los dos valores
      plugins: {
        legend: leyenda(tema),
        tooltip: {
          callbacks: {
            title: (items) => `Día: ${items[0]?.label ?? ''}`,
            label: (c) => `${c.dataset.label}: ${pesos(Number(c.raw))}`,
          },
        },
      },
      scales: {
        x: { grid: { display: false }, ticks: { color: tema.tinta, maxTicksLimit: 11, maxRotation: 0 } },
        y: ejePesos(tema),
      },
    },
    plugins: [aireEnLaLeyenda],
  });
}

// ---- Entradas y candy: barras apiladas ----
export function graficoEntradasYCandy(barras: BarraVentas[]): ArmarGrafico {
  return (tema) => ({
    type: 'bar',
    data: {
      labels: barras.map((b) => b.etiqueta),
      datasets: [
        {
          label: 'Entradas',
          data: barras.map((b) => b.entradas),
          backgroundColor: tema.rojo,
          maxBarThickness: ANCHO_BARRA,
          // una línea del color del fondo separa las dos partes
          borderColor: tema.superficie,
          borderWidth: { top: 2 },
          borderSkipped: false,
        },
        {
          label: 'Candy',
          data: barras.map((b) => b.candy),
          backgroundColor: AZUL,
          maxBarThickness: ANCHO_BARRA,
          borderRadius: { topLeft: 4, topRight: 4 },
        },
      ],
    },
    options: {
      interaction: { mode: 'index', intersect: false },
      plugins: {
        legend: leyenda(tema),
        tooltip: { callbacks: { label: (c) => `${c.dataset.label}: ${pesos(Number(c.raw))}` } },
      },
      scales: {
        x: { stacked: true, grid: { display: false }, ticks: { color: tema.tinta } },
        y: { ...ejePesos(tema), stacked: true },
      },
    },
    plugins: [aireEnLaLeyenda],
  });
}

// ---- Ocupación: un círculo por día y horario ----
// El tamaño es relativo al horario más lleno del período: si no, con pocas ventas serían todos puntitos iguales.
export function graficoOcupacion(puntos: PuntoOcupacion[]): ArmarGrafico {
  const maximo = Math.max(...puntos.map((p) => p.porcentaje));
  const horas: string[] = [];
  for (const p of puntos) horas[p.renglon] = p.hora;

  return (tema) => ({
    type: 'bubble',
    data: {
      datasets: [
        {
          data: puntos.map((p) => ({ x: p.columna, y: p.renglon })) as BubbleDataPoint[], // el radio se calcula abajo
          backgroundColor: tema.rojo,
          borderColor: tema.superficie,
          borderWidth: 1,
        },
      ],
    },
    options: {
      // El radio depende del ancho: si cambia (al girar el celular), se vuelven a cargar los puntos para recalcularlo
      onResize: (grafico) => {
        grafico.data.datasets[0].data = [...grafico.data.datasets[0].data];
      },
      elements: {
        point: {
          hitRadius: 10, // los círculos chicos también se pueden tocar
          hoverRadius: 2,
          // Con la raíz, lo proporcional al porcentaje es la superficie del círculo, que es lo que compara el ojo
          radius: (c) => {
            const relativo = maximo > 0 ? (puntos[c.dataIndex]?.porcentaje ?? 0) / maximo : 0;
            return Math.max(3, Math.sqrt(relativo) * (esAngosto(c.chart) ? 14 : 22));
          },
        },
      },
      plugins: {
        legend: { display: false },
        tooltip: {
          callbacks: {
            label: (c) => {
              const p = puntos[c.dataIndex];
              const funciones = p.funciones === 1 ? '1 función' : `${p.funciones} funciones`;
              return `${p.dia} ${p.hora}: ${textoPorcentaje(p.porcentaje)} ocupado (${funciones})`;
            },
          },
        },
      },
      scales: {
        x: {
          min: -0.6,
          max: 6.6,
          grid: { display: false },
          afterBuildTicks: (eje) => (eje.ticks = DIAS_SEMANA.map((_, i) => ({ value: i }))),
          ticks: { color: tema.tinta, autoSkip: false, callback: (v) => DIAS_SEMANA[Number(v)] },
        },
        y: {
          reverse: true, // el horario más temprano, arriba
          min: -0.6,
          max: horas.length - 0.4,
          grid: { color: tema.borde },
          border: { display: false },
          afterBuildTicks: (eje) => (eje.ticks = horas.map((_, i) => ({ value: i }))),
          ticks: { color: tema.tinta, autoSkip: false, callback: (v) => horas[Number(v)] },
        },
      },
    },
  });
}
