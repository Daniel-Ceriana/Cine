import { Column, CreateDateColumn, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import { Usuario } from '../usuarios/usuario.entity.js';

// Una por persona y por película: lo garantiza la base (restricción resenias_una_por_persona)
@Entity('resenias')
export class ReseniaEntidad {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'pelicula_id', type: 'uuid' })
  peliculaId!: string;

  @Column({ name: 'usuario_id', type: 'uuid' })
  usuarioId!: string;

  @ManyToOne(() => Usuario)
  @JoinColumn({ name: 'usuario_id' })
  usuario!: Usuario;

  @Column({ type: 'int' })
  estrellas!: number;

  @Column({ type: 'varchar', nullable: true })
  comentario!: string | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @Column({ name: 'updated_at', type: 'timestamptz', default: () => 'now()' })
  updatedAt!: Date;
}
