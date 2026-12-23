import type { Rol, TipoCuenta } from '@picture-house/compartido';
import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn } from 'typeorm';
import { numerico } from '../base-de-datos/transformadores.js';

@Entity('usuarios')
export class Usuario {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  // Siempre en minúsculas y sin espacios (lo normaliza el DTO)
  @Column({ type: 'varchar' })
  email!: string;

  // select: false -> las consultas comunes NO traen el hash: hay que pedirlo a propósito (solo lo hace el login).
  // Así no puede terminar en una respuesta por descuido.
  @Column({ name: 'password_hash', type: 'text', select: false })
  passwordHash!: string;

  @Column({ type: 'varchar' })
  nombre!: string;

  @Column({ type: 'varchar' })
  apellido!: string;

  // Una fecha sin hora es texto 'YYYY-MM-DD': como Date, se correría un día según la zona horaria
  @Column({ name: 'fecha_nacimiento', type: 'date' })
  fechaNacimiento!: string;

  @Column({ type: 'varchar', default: 'cliente' })
  rol!: Rol;

  @Column({ type: 'varchar', default: 'normal' })
  tipo!: TipoCuenta;

  @Column({ type: 'int', default: 0 })
  puntos!: number;

  @Column({ type: 'numeric', precision: 12, scale: 2, default: 0, transformer: numerico })
  credito!: number;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;
}
