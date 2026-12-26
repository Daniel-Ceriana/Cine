import { Column, CreateDateColumn, Entity, OneToMany, PrimaryGeneratedColumn } from 'typeorm';
import { numerico } from '../base-de-datos/transformadores.js';
import { ComboItemEntidad } from './combo-item.entity.js';

@Entity('combos')
export class ComboEntidad {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'varchar' })
  nombre!: string;

  @Column({ type: 'varchar', nullable: true })
  descripcion!: string | null;

  @Column({ name: 'imagen_url', type: 'varchar' })
  imagenUrl!: string;

  @Column({ type: 'numeric', precision: 12, scale: 2, transformer: numerico })
  precio!: number;

  @Column({ type: 'int' })
  orden!: number;

  @Column({ type: 'boolean' })
  activo!: boolean;

  @Column({ type: 'boolean' })
  destacado!: boolean;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  // El otro lado de ComboItemEntidad.combo. Acá no hay ninguna columna: la clave foránea está en combo_items. Sirve para
  // pedir el combo con sus renglones (`relations: { items: ... }`)
  @OneToMany(() => ComboItemEntidad, (item) => item.combo)
  items!: ComboItemEntidad[];
}
