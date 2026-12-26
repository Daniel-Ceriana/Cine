import type { TipoCupon } from '@picture-house/compartido';
import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn } from 'typeorm';
import { numerico } from '../base-de-datos/transformadores.js';

@Entity('cupones')
export class CuponEntidad {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'varchar' })
  nombre!: string;

  @Column({ type: 'varchar' })
  tipo!: TipoCupon;

  @Column({ type: 'numeric', precision: 5, scale: 2, transformer: numerico })
  porcentaje!: number;

  @Column({ name: 'edad_min', type: 'int', nullable: true })
  edadMin!: number | null;

  @Column({ name: 'edad_max', type: 'int', nullable: true })
  edadMax!: number | null; // null = sin tope

  @Column({ type: 'boolean' })
  activo!: boolean;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;
}
