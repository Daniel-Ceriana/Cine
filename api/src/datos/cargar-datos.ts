import type { Rol } from '@picture-house/compartido';
import { randomUUID } from 'node:crypto';
import { DataSource, EntityManager, In } from 'typeorm';
import { ImagenEntidad } from '../archivos/imagen.entity.js';
import { CuponEntidad } from '../beneficios/cupon.entity.js';
import { Promocion2x1Entidad } from '../beneficios/promocion-2x1.entity.js';
import { RecompensaEntidad } from '../beneficios/recompensa.entity.js';
import { CategoriaEntidad } from '../candy/categoria.entity.js';
import { ComboItemEntidad } from '../candy/combo-item.entity.js';
import { ComboEntidad } from '../candy/combo.entity.js';
import { ProductoEntidad } from '../candy/producto.entity.js';
import { hoyAr, momentoAr, sumarDias } from '../comun/fechas-ar.js';
import { CompraItemEntidad } from '../compras/compra-item.entity.js';
import { CompraButaca } from '../compras/compra-butaca.entity.js';
import { Compra } from '../compras/compra.entity.js';
import { CreditoMovimiento, PuntosMovimiento } from '../compras/movimientos.entity.js';
import { FuncionEntidad } from '../funciones/funcion.entity.js';
import { calcularFinBloqueo } from '../funciones/horarios.js';
import { GeneroEntidad } from '../peliculas/genero.entity.js';
import { PeliculaEntidad } from '../peliculas/pelicula.entity.js';
import { tiene2x1 } from '../precios/dos-por-uno.js';
import { ReseniaEntidad } from '../resenias/resenia.entity.js';
import { ButacaEntidad } from '../salas/butaca.entity.js';
import { SalaEntidad } from '../salas/sala.entity.js';
import { Usuario } from '../usuarios/usuario.entity.js';
import { BUTACAS } from './butacas.js';
import { CATEGORIAS, COMBOS, DIAS_2X1, PRODUCTOS } from './candy.js';
import { GENEROS, PELICULAS } from './peliculas.js';

const DIAS_ATRAS = 3; // para que haya funciones pasadas y ranking de más vendidas
const DIAS_ADELANTE = 10;

const SALAS = [
  { numero: 1, nombre: 'Sala 1', formato: '2D', precio: 5000 },
  { numero: 2, nombre: 'Sala 2', formato: '3D', precio: 6500 },
  { numero: 3, nombre: 'Sala 3', formato: '4D', precio: 8000 },
  { numero: 4, nombre: 'Sala 4', formato: '5D', precio: 9500 },
  { numero: 5, nombre: 'Sala 5', formato: '2D', precio: 5500 }, // la función que está por empezar, para probar la validación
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

const RESENIAS: [rol: Rol, pelicula: string, estrellas: number, comentario: string | null][] = [
  ['cliente', 'Pochoclo Galáctico', 5, 'Me reí de principio a fin. Fui con mis sobrinos y quieren volver.'],
  ['empleado_entradas', 'Pochoclo Galáctico', 4, 'Muy divertida, aunque el final se hace un poco largo.'],
  ['empleado_candy', 'Pochoclo Galáctico', 4, null],
  ['admin', 'El Último Proyector', 5, 'Una carta de amor al cine de barrio.'],
  ['empleado_candy', 'Noche de Estreno', 3, 'Entretenida, pero esperaba más.'],
];

// Lo que se vacía antes de cargar. Las cuentas y las sesiones quedan, y también las imágenes que subió el propietario.
const TABLAS =
  'compra_butacas, compra_items, compra_combos, compras, puntos_movimientos, credito_movimientos, notificaciones, ' +
  'resenias, alertas_estreno, funciones, pelicula_generos, peliculas, generos, butacas, salas, log_actividad, ' +
  'combo_items, combos, productos, categorias_producto, cupones, recompensas';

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
  productos: number;
  combos: number;
  funcionConVentas: string; // para probar la cancelación
  porEmpezar: { conCandy: string; sinCandy: string }; // códigos para probar la validación
}

// npm run datos -w api: vacía el catálogo y las compras y los vuelve a cargar. Todo en una transacción.
export function cargarDatos(base: DataSource): Promise<ResumenCarga> {
  exigirBaseLocal((base.options as { url: string }).url);

  return base.transaction(async (manager) => {
    await vaciar(manager);
    return cargar(manager);
  });
}

export async function vaciar(manager: EntityManager): Promise<void> {
  await manager.query(`truncate ${TABLAS}`);
  await manager.delete(ImagenEntidad, { base: true });
}

// Las fechas se calculan a partir de hoy. Lo usan el comando de arriba y el reinicio de la demo (demo/demo.service.ts).
export async function cargar(manager: EntityManager): Promise<ResumenCarga> {
  const hoy = hoyAr();

  await manager.insert(ButacaEntidad, BUTACAS);
  const salas = await manager.save(SALAS.map((s) => manager.create(SalaEntidad, { ...s, activa: true })));
  const generos = await manager.save(GENEROS.map((nombre) => manager.create(GeneroEntidad, { nombre })));

  await manager.insert(
    ImagenEntidad,
    PELICULAS.map((p) => ({ url: p.imagen_url, nombre: p.nombre, carpeta: 'peliculas' as const, base: true })),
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
          pelicula,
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

  // Empieza en media hora (en múltiplos de 5 minutos), sea la hora que sea: se puede validar desde que se cargan los datos
  const pelicula = peliculas.find((p) => p.nombre === 'Pochoclo Galáctico')!;
  const inicio = new Date(Math.ceil((Date.now() + 30 * 60_000) / 300_000) * 300_000);
  const porEmpezar = await manager.save(
    manager.create(FuncionEntidad, {
      peliculaId: pelicula.id,
      salaId: salas.find((s) => s.numero === 5)!.id,
      serieId: randomUUID(),
      inicio,
      finBloqueo: calcularFinBloqueo(inicio, pelicula.duracionMinutos),
      idioma: 'castellano',
      precioBase: 5500,
      conPreventa: false,
      activa: true,
    }),
  );

  const candy = await cargarCandy(manager);
  const compras = await cargarCompras(manager, funciones, porEmpezar);
  await cargarBeneficios(manager);
  return { peliculas: peliculas.length, funciones: funciones.length + 1, ...candy, ...compras };
}

async function cargarCandy(manager: EntityManager) {
  const deProducto = (imagen: string) => `/productos/${imagen}.svg`;
  const deCombo = (imagen: string) => `/combos/${imagen}.svg`;
  // Varios productos comparten imagen, y en la galería cada una va una sola vez
  await manager.insert(ImagenEntidad, [
    ...[...new Set(PRODUCTOS.map((p) => p.imagen))].map((i) => ({
      url: deProducto(i),
      nombre: i,
      carpeta: 'productos' as const,
      base: true,
    })),
    ...COMBOS.map((c) => ({ url: deCombo(c.imagen), nombre: c.nombre, carpeta: 'combos' as const, base: true })),
  ]);

  const categorias = await manager.save(
    CATEGORIAS.map((nombre, i) => manager.create(CategoriaEntidad, { nombre, orden: i + 1, activa: true })),
  );
  const productos: ProductoEntidad[] = [];
  for (const categoria of categorias) {
    const suyos = PRODUCTOS.filter((p) => p.categoria === categoria.nombre);
    productos.push(
      ...(await manager.save(
        suyos.map((p, i) =>
          manager.create(ProductoEntidad, {
            categoria,
            nombre: p.nombre,
            descripcion: p.descripcion,
            precio: p.precio,
            costoPuntos: p.costo_puntos,
            imagenUrl: deProducto(p.imagen),
            orden: i + 1,
            activo: true,
          }),
        ),
      )),
    );
  }

  for (const [i, { items, imagen, ...datos }] of COMBOS.entries()) {
    const combo = await manager.save(
      manager.create(ComboEntidad, { ...datos, imagenUrl: deCombo(imagen), orden: i + 1, activo: true }),
    );
    await manager.insert(
      ComboItemEntidad,
      items.map(([nombre, cantidad]) => ({
        comboId: combo.id,
        productoId: productos.find((p) => p.nombre === nombre)!.id,
        cantidad,
      })),
    );
  }
  return { productos: productos.length, combos: COMBOS.length };
}

async function cargarBeneficios(manager: EntityManager): Promise<void> {
  await manager.insert(CuponEntidad, [
    { nombre: 'Primera compra', tipo: 'primera_compra', porcentaje: 20, activo: true },
    { nombre: 'Jubilados', tipo: 'rango_edad', porcentaje: 30, edadMin: 51, activo: true },
  ]);
  await manager.insert(RecompensaEntidad, { nombre: 'Entrada', tipo: 'entrada', costoPuntos: 5000, activa: true });
  // Los 7 días existen siempre (los crea la migración): acá solo se prenden y se apagan
  await manager.updateAll(Promocion2x1Entidad, { activa: false });
  await manager.update(Promocion2x1Entidad, { diaSemana: In(DIAS_2X1) }, { activa: true });
}

// Compras para probar la cancelación, el mapa de butacas del admin, el ranking, la validación y las reseñas
async function cargarCompras(manager: EntityManager, funciones: FuncionEntidad[], porEmpezar: FuncionEntidad) {
  const ahora = Date.now();
  let codigo = 0;

  const comprar = async (f: FuncionEntidad, butacas: string[], datos: Partial<Compra> = {}) => {
    const total = datos.total ?? f.precioBase * butacas.length;
    const estado = datos.estado ?? 'pagada';
    const enDinero = butacas.length - (datos.descuento2x1 ?? 0) / f.precioBase; // las últimas son las gratis del 2x1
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
        precioEntrada: f.precioBase,
        pagadaAt: estado === 'pagada' ? new Date(Math.min(ahora, f.inicio.getTime()) - 3_600_000) : null,
      }),
    );
    await manager.insert(
      CompraButaca,
      butacas.map((butacaCodigo, i) => ({
        compraId: compra.id,
        funcionId: f.id,
        butacaCodigo,
        // con puntos, la primera entrada no se paga en dinero
        precio: (datos.puntosUsados && i === 0) || i >= enDinero ? 0 : f.precioBase,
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

    // El saldo, y los movimientos que lo explican. Con fechas distintas, para que el historial se lea en orden
    const base = { usuarioId: cliente.id };
    const hace = (dias: number) => new Date(ahora - dias * 86_400_000);
    await manager.insert(PuntosMovimiento, [
      { ...base, tipo: 'ajuste', createdAt: hace(10), puntos: 6000, descripcion: 'Saldo de prueba' },
      { ...base, tipo: 'ganado', createdAt: hace(4), puntos: 8500, descripcion: 'Compra de prueba', compraId: una.id },
      { ...base, tipo: 'canje', createdAt: hace(2), puntos: -5000, descripcion: 'Entrada con puntos', compraId: otra.id },
      { ...base, tipo: 'ganado', createdAt: hace(1), puntos: 5000, descripcion: 'Compra de prueba', compraId: otra.id },
    ]);
    // Fue a ver dos películas: una ya la reseñó y la otra le falta
    const vistas = ['Pochoclo Galáctico', 'El Último Proyector'].map((n) => pasadas.findLast((f) => f.pelicula.nombre === n)!);
    for (const [i, f] of vistas.entries()) {
      const { id } = await comprar(f, ['G10'], { ...deLaCuenta, entradaValidadaAt: f.inicio });
      const descripcion = `Compra para ${f.pelicula.nombre}`;
      await manager.insert(PuntosMovimiento, { ...base, tipo: 'ganado', createdAt: hace(3 - i), puntos: f.precioBase, descripcion, compraId: id });
    }
    await manager.insert(CreditoMovimiento, [
      { ...base, createdAt: hace(10), monto: 4000, descripcion: 'Saldo de prueba' },
      { ...base, createdAt: hace(4), monto: -1500, descripcion: 'Usado en una compra', compraId: una.id },
    ]);
    await manager.update(Usuario, cliente.id, { puntos: 24_500, credito: 2500 });
  }
  await comprar(elegida, ['H8', 'H9', 'H10'], { nombre: 'Marta Sin Cuenta', email: 'marta@example.com' });
  await comprar(elegida, ['S14'], {
    nombre: 'Pedro Pagando',
    email: 'pedro@example.com',
    estado: 'pendiente',
    expiraAt: new Date(ahora + 30 * 60_000), // 30 minutos, para llegar a verla en el mapa
  });

  // Cuatro entradas en un día de 2x1: se pagan dos (para el reporte)
  const con2x1 = funciones.find((f) => f.inicio.getTime() > ahora && tiene2x1(f.inicio, DIAS_2X1));
  if (con2x1) {
    const mitad = con2x1.precioBase * 2;
    await comprar(con2x1, ['G8', 'G9', 'G10', 'G11'], { subtotal: mitad * 2, total: mitad, descuento2x1: mitad });
  }

  // Las reseñas son de las cuentas demo, y cada una fue a ver la película: es la misma regla que para cualquiera
  const cuentas = await manager.findBy(Usuario, { tipo: 'demo' });
  for (const [rol, nombre, estrellas, comentario] of RESENIAS) {
    const cuenta = cuentas.find((c) => c.rol === rol);
    const f = pasadas.find((p) => p.pelicula.nombre === nombre);
    if (!cuenta || !f) continue;
    if (rol !== 'cliente') {
      const butaca = `L${10 + cuentas.indexOf(cuenta)}`;
      await comprar(f, [butaca], { usuarioId: cuenta.id, nombre: `${cuenta.nombre} ${cuenta.apellido}`, email: cuenta.email });
    }
    await manager.insert(ReseniaEntidad, { peliculaId: f.peliculaId, usuarioId: cuenta.id, estrellas, comentario });
  }

  // Dos códigos listos para validar: uno sirve en la puerta y en el candy, y el otro solo en la puerta
  const total = porEmpezar.precioBase * 2 + 8500 + 2 * 3500;
  const deCandy = { subtotal: total, total, tieneCandy: true, candySubtotal: 15_500 };
  const conCandy = await comprar(porEmpezar, ['F10', 'F11'], { nombre: 'Carla Con Candy', email: 'carla@example.com', ...deCandy });
  await manager.insert(CompraItemEntidad, [
    { compraId: conCandy.id, nombre: 'Pochoclos grandes', cantidad: 1, precioUnitario: 8500 },
    { compraId: conCandy.id, nombre: 'Gaseosa', cantidad: 2, precioUnitario: 3500 },
  ]);
  const sinCandy = await comprar(porEmpezar, ['F14'], { nombre: 'Sergio Sin Candy', email: 'sergio@example.com' });
  return {
    compras: codigo,
    funcionConVentas: elegida.id,
    porEmpezar: { conCandy: conCandy.codigo, sinCandy: sinCandy.codigo },
  };
}
