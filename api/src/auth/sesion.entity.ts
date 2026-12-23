import { Column, CreateDateColumn, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import { Usuario } from '../usuarios/usuario.entity.js';

// Una sesión iniciada en un dispositivo. Mientras la fila exista y no venza, la sesión vale; borrarla la cierra.
@Entity('sesiones')
export class Sesion {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'usuario_id', type: 'uuid' })
  usuarioId!: string;

  // Muchas sesiones de un usuario. Con `relations: { usuario: true }` TypeORM trae los dos en una sola consulta (join)
  @ManyToOne(() => Usuario)
  @JoinColumn({ name: 'usuario_id' })
  usuario!: Usuario;

  @Column({ name: 'token_hash', type: 'char', length: 64 })
  tokenHash!: string;

  // El que se reemplazó en la última renovación (ver SesionesService.renovar)
  @Column({ name: 'token_anterior_hash', type: 'char', length: 64, nullable: true })
  tokenAnteriorHash!: string | null;

  @Column({ name: 'rotada_at', type: 'timestamptz' })
  rotadaAt!: Date;

  @Column({ name: 'vence_at', type: 'timestamptz' })
  venceAt!: Date;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;
}
