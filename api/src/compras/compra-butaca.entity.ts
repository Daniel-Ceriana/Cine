import type { Relation } from 'typeorm';
import { Column, CreateDateColumn, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import { numerico } from '../base-de-datos/transformadores.js';
import { Compra } from './compra.entity.js';

@Entity('compra_butacas')
export class CompraButaca {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'compra_id', type: 'uuid' })
  compraId!: string;

  @ManyToOne(() => Compra, (compra) => compra.butacas)
  @JoinColumn({ name: 'compra_id' })
  compra!: Relation<Compra>;

  @Column({ name: 'funcion_id', type: 'uuid' })
  funcionId!: string;

  @Column({ name: 'butaca_codigo', type: 'varchar' })
  butacaCodigo!: string;

  @Column({ type: 'numeric', precision: 12, scale: 2, transformer: numerico })
  precio!: number; // lo que se cobra en dinero: con puntos o gratis por el 2x1, solo el recargo VIP

  @Column({ name: 'con_puntos', type: 'boolean', default: false })
  conPuntos!: boolean;

  @Column({ type: 'varchar', default: 'reservada' })
  estado!: 'reservada' | 'vendida' | 'liberada';

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;
}
