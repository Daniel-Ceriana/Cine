import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn } from 'typeorm';

@Entity('notificaciones')
export class Notificacion {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'usuario_id', type: 'uuid' })
  usuarioId!: string;

  @Column({ type: 'varchar' })
  tipo!: 'compra' | 'canje' | 'sistema' | 'cancelacion' | 'estreno';

  @Column({ type: 'varchar' })
  titulo!: string;

  @Column({ type: 'varchar' })
  mensaje!: string;

  @Column({ name: 'compra_id', type: 'uuid', nullable: true })
  compraId!: string | null;

  @Column({ type: 'boolean', default: false })
  leida!: boolean;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;
}
