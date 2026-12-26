import type { TipoRecompensa } from '@picture-house/compartido';
import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn } from 'typeorm';

// Cuántos puntos cuesta canjear algo. Hoy hay una sola fila, la de la entrada (la crea la migración)
@Entity('recompensas')
export class RecompensaEntidad {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'varchar' })
  nombre!: string;

  @Column({ type: 'varchar' })
  tipo!: TipoRecompensa;

  @Column({ name: 'costo_puntos', type: 'int' })
  costoPuntos!: number;

  @Column({ type: 'boolean' })
  activa!: boolean;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;
}
