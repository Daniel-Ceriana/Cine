import type { Relation } from 'typeorm';
import { Column, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import { numerico } from '../base-de-datos/transformadores.js';
import { Compra } from './compra.entity.js';

// Un producto de una compra pagada, con su nombre y su precio de ese momento: si después cambian, la compra no
@Entity('compra_items')
export class CompraItemEntidad {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'compra_id', type: 'uuid' })
  compraId!: string;

  @ManyToOne(() => Compra, (compra) => compra.items)
  @JoinColumn({ name: 'compra_id' })
  compra!: Relation<Compra>;

  @Column({ name: 'producto_id', type: 'uuid', nullable: true })
  productoId!: string | null; // null si después se eliminó

  @Column({ type: 'varchar' })
  nombre!: string;

  @Column({ name: 'combo_nombre', type: 'varchar', nullable: true })
  comboNombre!: string | null; // vino dentro de ese combo: va con precio 0, porque se cobra el combo

  @Column({ type: 'int' })
  cantidad!: number;

  @Column({ name: 'precio_unitario', type: 'numeric', precision: 12, scale: 2, default: 0, transformer: numerico })
  precioUnitario!: number;

  @Column({ name: 'puntos_unitarios', type: 'int', default: 0 })
  puntosUnitarios!: number;
}
