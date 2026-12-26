import type { DataSourceOptions } from 'typeorm';
import { ImagenEntidad } from '../archivos/imagen.entity.js';
import { Sesion } from '../auth/sesion.entity.js';
import { CuponEntidad } from '../beneficios/cupon.entity.js';
import { Promocion2x1Entidad } from '../beneficios/promocion-2x1.entity.js';
import { RecompensaEntidad } from '../beneficios/recompensa.entity.js';
import { CategoriaEntidad } from '../candy/categoria.entity.js';
import { ComboItemEntidad } from '../candy/combo-item.entity.js';
import { ComboEntidad } from '../candy/combo.entity.js';
import { ProductoEntidad } from '../candy/producto.entity.js';
import { Notificacion } from '../avisos/notificacion.entity.js';
import { CompraButaca } from '../compras/compra-butaca.entity.js';
import { Compra } from '../compras/compra.entity.js';
import { CreditoMovimiento, PuntosMovimiento } from '../compras/movimientos.entity.js';
import { FuncionEntidad } from '../funciones/funcion.entity.js';
import { LogActividad } from '../log/log-actividad.entity.js';
import { GeneroEntidad } from '../peliculas/genero.entity.js';
import { PeliculaEntidad } from '../peliculas/pelicula.entity.js';
import { ReglaVenta } from '../reglas-venta/regla-venta.entity.js';
import { SalaEntidad } from '../salas/sala.entity.js';
import { Usuario } from '../usuarios/usuario.entity.js';
import { Inicial1797897600000 } from './migraciones/1797897600000-Inicial.js';
import { Cuentas1798070400000 } from './migraciones/1798070400000-Cuentas.js';
import { Imagenes1798329600000 } from './migraciones/1798329600000-Imagenes.js';
import { CandyBeneficios1798416000000 } from './migraciones/1798416000000-CandyBeneficios.js';

// Configuración de TypeORM que comparten la API (app.module.ts) y los comandos de migración (data-source.ts), para
// que las dos usen exactamente la misma base, entidades y migraciones.
// Las entidades y migraciones se listan a mano (en vez de buscarlas por carpeta): se ve de un vistazo qué hay.
export function opcionesBaseDeDatos(url: string): DataSourceOptions {
  return {
    type: 'postgres',
    url,
    entities: [
      LogActividad,
      Usuario,
      Sesion,
      GeneroEntidad,
      PeliculaEntidad,
      SalaEntidad,
      FuncionEntidad,
      ReglaVenta,
      ImagenEntidad,
      CategoriaEntidad,
      ProductoEntidad,
      ComboEntidad,
      ComboItemEntidad,
      CuponEntidad,
      RecompensaEntidad,
      Promocion2x1Entidad,
      Compra,
      CompraButaca,
      PuntosMovimiento,
      CreditoMovimiento,
      Notificacion,
    ],
    migrations: [Inicial1797897600000, Cuentas1798070400000, Imagenes1798329600000, CandyBeneficios1798416000000],
    migrationsTableName: 'migraciones', // tabla donde TypeORM anota qué migraciones ya se aplicaron
    migrationsRun: true, // al arrancar, la API aplica las migraciones pendientes (así se publican solas en Render)
    synchronize: false, // NUNCA crear tablas a partir de las entidades: la estructura la definen solo las migraciones
  };
}
