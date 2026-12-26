import type { Relation } from 'typeorm';
import { Column, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import { numerico } from '../base-de-datos/transformadores.js';
import { Compra } from './compra.entity.js';

@Entity('compra_combos')
export class CompraCombo {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'compra_id', type: 'uuid' })
  compraId!: string;

  @ManyToOne(() => Compra, (compra) => compra.combos)
  @JoinColumn({ name: 'compra_id' })
  compra!: Relation<Compra>;

  @Column({ name: 'combo_id', type: 'uuid', nullable: true })
  comboId!: string | null;

  @Column({ type: 'varchar' })
  nombre!: string;

  @Column({ type: 'int' })
  cantidad!: number;

  @Column({ name: 'precio_unitario', type: 'numeric', precision: 12, scale: 2, transformer: numerico })
  precioUnitario!: number;
}
