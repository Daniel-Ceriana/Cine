import { randomUUID } from 'node:crypto';
import { DataSource, EntityManager } from 'typeorm';
import { ImagenEntidad } from '../archivos/imagen.entity.js';
import { hoyAr, momentoAr, sumarDias } from '../comun/fechas-ar.js';
import { CompraButaca } from '../compras/compra-butaca.entity.js';
import { Compra } from '../compras/compra.entity.js';
import { CreditoMovimiento, PuntosMovimiento } from '../compras/movimientos.entity.js';
import { FuncionEntidad } from '../funciones/funcion.entity.js';
import { calcularFinBloqueo } from '../funciones/horarios.js';
import { GeneroEntidad } from '../peliculas/genero.entity.js';
import { PeliculaEntidad } from '../peliculas/pelicula.entity.js';
import { SalaEntidad } from '../salas/sala.entity.js';
import { Usuario } from '../usuarios/usuario.entity.js';
import { BUTACAS } from './butacas.js';
import { GENEROS, PELICULAS } from './peliculas.js';

const DIAS_ATRAS = 3; // para que haya funciones pasadas y ranking de más vendidas
const DIAS_ADELANTE = 10;

const SALAS = [
  { numero: 1, nombre: 'Sala 1', formato: '2D', precio: 5000 },
  { numero: 2, nombre: 'Sala 2', formato: '3D', precio: 6500 },
  { numero: 3, nombre: 'Sala 3', formato: '4D', precio: 8000 },
  { numero: 4, nombre: 'Sala 4', formato: '5D', precio: 9500 },
] as const;

// Qué se da en cada sala, todos los días
const GRILLA: [sala: number, hora: string, pelicula: string, idioma: 'castellano' | 'subtitulada'][] = [
  [1, '14:00', 'Pochoclo Galáctico', 'castellano'],
  [1, '17:00', 'El Último Proyector', 'castellano'],
  [1, '20:00', 'Noche de Estreno', 'subtitulada'],
  [1, '22:30', 'La Sala Vacía', 'subtitulada'],
  [2, '15:00', 'Rollo Perdido', 'castellano'],
  [2, '18:00', 'Butaca 14', 'subtitulada'],
  [2, '21:00', 'Código Cero Uno', 'subtitulada'],
  [3, '16:00', 'Guardianes del Bosque Azul', 'castellano'],
  [3, '19:00', 'Avengers endgame', 'castellano'],
  [4, '14:00', 'Cortina Roja', 'castellano'], // se estrena en 3 días y está en preventa
  [4, '17:30', 'Harry Potter y la piedra filosofal', 'castellano'],
  [4, '20:30', 'Terminator 2: El juicio final', 'subtitulada'],
];

// Lo que se vacía antes de cargar. Las cuentas y las sesiones quedan.
const TABLAS =
  'compra_butacas, compra_items, compra_combos, compras, puntos_movimientos, credito_movimientos, notificaciones, ' +
  'resenias, alertas_estreno, funciones, pelicula_generos, peliculas, generos, butacas, salas, imagenes, log_actividad';

// Si la base está en esta computadora. Es el control que impide vaciar Neon por error.
export function exigirBaseLocal(url: string): void {
  const { hostname } = new URL(url);
  if (!['localhost', '127.0.0.1', '[::1]'].includes(hostname)) {
    throw new Error(`Los datos de prueba solo se cargan en una base local, y DATABASE_URL apunta a ${hostname}. No se tocó nada.`);
  }
}

export interface ResumenCarga {
  peliculas: number;
  funciones: number;
  compras: number;
  funcionConVentas: string; // para probar la cancelación
}

// Vacía el catálogo y las compras y los vuelve a cargar, con fechas relativas a hoy. Todo en una transacción.
export function cargarDatos(base: DataSource): Promise<ResumenCarga> {
  exigirBaseLocal((base.options as { url: string }).url);

  return base.transaction(async (manager) => {
    await manager.query(`truncate ${TABLAS}`);
    const hoy = hoyAr();

    await manager.createQueryBuilder().insert().into('butacas', Object.keys(BUTACAS[0])).values(BUTACAS).execute();
    const salas = await manager.save(SALAS.map((s) => manager.create(SalaEntidad, { ...s, activa: true })));
    const generos = await manager.save(GENEROS.map((nombre) => manager.create(GeneroEntidad, { nombre })));

    await manager.insert(
      ImagenEntidad,
      PELICULAS.map((p) => ({ url: p.imagen_url, nombre: p.nombre, carpeta: 'peliculas' as const })),
    );
    const peliculas = await manager.save(
      PELICULAS.map((p) =>
        manager.create(PeliculaEntidad, {
          nombre: p.nombre,
          sinopsis: p.sinopsis,
          imagenUrl: p.imagen_url,
          duracionMinutos: p.duracion_minutos,
          restriccionEdad: p.restriccion_edad,
          fechaEstreno: sumarDias(hoy, p.estreno),
          precioPreventa: p.precio_preventa,
          diasPreventa: p.dias_preventa,
          activa: true,
          destacada: p.destacada,
          generos: generos.filter((g) => p.generos.includes(g.nombre)),
        }),
      ),
    );

    const funciones: FuncionEntidad[] = [];
    for (const [numero, hora, nombre, idioma] of GRILLA) {
      const sala = salas.find((s) => s.numero === numero)!;
      const pelicula = peliculas.find((p) => p.nombre === nombre)!;
      const serieId = randomUUID();
      for (let dia = -DIAS_ATRAS; dia < DIAS_ADELANTE; dia++) {
        const fecha = sumarDias(hoy, dia);
        if (fecha < pelicula.fechaEstreno) continue;
        const inicio = momentoAr(fecha, hora);
        funciones.push(
          manager.create(FuncionEntidad, {
            peliculaId: pelicula.id,
            salaId: sala.id,
            serieId,
            inicio,
            finBloqueo: calcularFinBloqueo(inicio, pelicula.duracionMinutos),
            idioma,
            precioBase: SALAS.find((s) => s.numero === numero)!.precio,
            conPreventa: pelicula.diasPreventa > 0,
            activa: true,
          }),
        );
      }
    }
    await manager.save(funciones);

    const { compras, funcionConVentas } = await cargarCompras(manager, funciones);
    return { peliculas: peliculas.length, funciones: funciones.length, compras, funcionConVentas };
  });
}

// Compras para probar la cancelación, el mapa de butacas del admin y el ranking
async function cargarCompras(manager: EntityManager, funciones: FuncionEntidad[]) {
  const ahora = Date.now();
  let codigo = 0;

  const comprar = async (f: FuncionEntidad, butacas: string[], datos: Partial<Compra> = {}) => {
    const total = datos.total ?? f.precioBase * butacas.length;
    const estado = datos.estado ?? 'pagada';
    const compra = await manager.save(
      manager.create(Compra, {
        nombre: 'Visitante de prueba',
        email: 'visitante@example.com',
        subtotal: total,
        expiraAt: new Date(ahora),
        ...datos,
        funcionId: f.id,
        codigo: `TEST-${String(++codigo).padStart(4, '0')}`,
        estado,
        total,
        pagadaAt: estado === 'pagada' ? new Date(Math.min(ahora, f.inicio.getTime()) - 3_600_000) : null,
      }),
    );
    await manager.insert(
      CompraButaca,
      butacas.map((butacaCodigo, i) => ({
        compraId: compra.id,
        funcionId: f.id,
        butacaCodigo,
        precio: datos.puntosUsados && i === 0 ? 0 : f.precioBase, // con puntos, la primera entrada no se paga en dinero
        conPuntos: !!datos.puntosUsados && i === 0,
        estado: estado === 'pagada' ? ('vendida' as const) : ('reservada' as const),
      })),
    );
    return compra;
  };

  // Ranking: cuanto más temprano en la grilla, más entradas vendidas en los días anteriores
  const pasadas = funciones.filter((f) => f.inicio.getTime() < ahora - 86_400_000);
  const series = [...new Set(pasadas.map((f) => f.serieId))];
  for (const f of pasadas) {
    const cantidad = Math.max(1, 6 - series.indexOf(f.serieId));
    await comprar(f, Array.from({ length: cantidad }, (_, i) => `F${i + 6}`));
  }

  // La función con ventas: la primera de la sala 1 que empieza dentro de más de un día. Tiene un ejemplo de cada caso.
  const [elegida] = funciones.filter((f) => {
    const falta = f.inicio.getTime() - ahora;
    return falta > 86_400_000 && f.precioBase === SALAS[0].precio;
  });
  const cliente = await manager.findOneBy(Usuario, { rol: 'cliente', tipo: 'demo' });
  if (cliente) {
    const deLaCuenta = { usuarioId: cliente.id, nombre: `${cliente.nombre} ${cliente.apellido}`, email: cliente.email };
    // Dos entradas, con 1.500 pagados con crédito: ganó 8.500 puntos
    const una = await comprar(elegida, ['E10', 'E11'], { ...deLaCuenta, creditoUsado: 1500 });
    // Dos entradas, una canjeada con puntos: ganó 5.000 puntos
    const otra = await comprar(elegida, ['E12', 'E13'], { ...deLaCuenta, total: 5000, puntosUsados: 5000 });

    // El saldo, y los movimientos que lo explican
    const base = { usuarioId: cliente.id };
    await manager.insert(PuntosMovimiento, [
      { ...base, tipo: 'ajuste', puntos: 6000, descripcion: 'Saldo de prueba' },
      { ...base, tipo: 'ganado', puntos: 8500, descripcion: 'Compra de prueba', compraId: una.id },
      { ...base, tipo: 'canje', puntos: -5000, descripcion: 'Entrada con puntos', compraId: otra.id },
      { ...base, tipo: 'ganado', puntos: 5000, descripcion: 'Compra de prueba', compraId: otra.id },
    ]);
    await manager.insert(CreditoMovimiento, [
      { ...base, monto: 4000, descripcion: 'Saldo de prueba' },
      { ...base, monto: -1500, descripcion: 'Usado en una compra', compraId: una.id },
    ]);
    await manager.update(Usuario, cliente.id, { puntos: 14_500, credito: 2500 });
  }
  await comprar(elegida, ['H8', 'H9', 'H10'], { nombre: 'Marta Sin Cuenta', email: 'marta@example.com' });
  await comprar(elegida, ['S14'], {
    nombre: 'Pedro Pagando',
    email: 'pedro@example.com',
    estado: 'pendiente',
    expiraAt: new Date(ahora + 30 * 60_000), // 30 minutos, para llegar a verla en el mapa
  });
  return { compras: codigo, funcionConVentas: elegida.id };
}
