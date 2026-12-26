import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn } from 'typeorm';
import { numerico } from '../base-de-datos/transformadores.js';

// El saldo de puntos y de crédito vive en `usuarios`; estas dos tablas son el historial que lo explica.

@Entity('puntos_movimientos')
export class PuntosMovimiento {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'usuario_id', type: 'uuid' })
  usuarioId!: string;

  @Column({ type: 'varchar' })
  tipo!: 'ganado' | 'canje' | 'devolucion' | 'ajuste';

  @Column({ type: 'int' })
  puntos!: number; // con signo: negativo = se restan

  @Column({ type: 'varchar' })
  descripcion!: string;

  @Column({ name: 'compra_id', type: 'uuid', nullable: true })
  compraId!: string | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;
}

@Entity('credito_movimientos')
export class CreditoMovimiento {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'usuario_id', type: 'uuid' })
  usuarioId!: string;

  @Column({ type: 'numeric', precision: 12, scale: 2, transformer: numerico })
  monto!: number;

  @Column({ type: 'varchar' })
  descripcion!: string;

  @Column({ name: 'compra_id', type: 'uuid', nullable: true })
  compraId!: string | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;
}
