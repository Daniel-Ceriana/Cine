import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';

// "Avisame cuando se puedan comprar entradas". Una por persona y por película
@Entity('alertas_estreno')
export class AlertaEstreno {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'pelicula_id', type: 'uuid' })
  peliculaId!: string;

  @Column({ name: 'usuario_id', type: 'uuid' })
  usuarioId!: string;

  @Column({ type: 'boolean', default: false })
  avisada!: boolean;

  @Column({ name: 'avisada_at', type: 'timestamptz', nullable: true })
  avisadaAt!: Date | null;
}
