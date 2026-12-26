import { Column, CreateDateColumn, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import { numerico } from '../base-de-datos/transformadores.js';
import { CategoriaEntidad } from './categoria.entity.js';

@Entity('productos')
export class ProductoEntidad {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'categoria_id', type: 'uuid' })
  categoriaId!: string;

  // Muchos productos son de una categoría. No se trae sola: hay que pedirla con `relations`
  @ManyToOne(() => CategoriaEntidad)
  @JoinColumn({ name: 'categoria_id' })
  categoria!: CategoriaEntidad;

  @Column({ type: 'varchar' })
  nombre!: string;

  @Column({ type: 'varchar', nullable: true })
  descripcion!: string | null;

  @Column({ type: 'numeric', precision: 12, scale: 2, transformer: numerico })
  precio!: number;

  @Column({ name: 'costo_puntos', type: 'int', nullable: true })
  costoPuntos!: number | null; // null = no se puede canjear

  @Column({ name: 'imagen_url', type: 'varchar' })
  imagenUrl!: string;

  @Column({ type: 'int' })
  orden!: number;

  @Column({ type: 'boolean' })
  activo!: boolean;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;
}
