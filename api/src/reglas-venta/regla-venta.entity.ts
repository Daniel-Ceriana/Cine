import { Column, Entity, PrimaryColumn } from 'typeorm';
import { numerico } from '../base-de-datos/transformadores.js';

// Tabla `configuracion`: los valores que el admin puede cambiar. (La carpeta configuracion/ es otra cosa: las variables de
// entorno del servidor.)
@Entity('configuracion')
export class ReglaVenta {
  @PrimaryColumn({ type: 'varchar' })
  clave!: string;

  @Column({ type: 'numeric', precision: 12, scale: 2, transformer: numerico })
  valor!: number;

  @Column({ type: 'varchar', nullable: true })
  descripcion!: string | null;
}
