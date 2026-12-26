import type { CarpetaImagen } from '@picture-house/compartido';
import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn } from 'typeorm';

@Entity('imagenes')
export class ImagenEntidad {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'varchar' })
  url!: string;

  @Column({ name: 'public_id', type: 'varchar', nullable: true })
  publicId!: string | null;

  @Column({ type: 'varchar' })
  nombre!: string;

  @Column({ type: 'varchar' })
  carpeta!: CarpetaImagen;

  @Column({ type: 'boolean', default: false })
  base!: boolean; // viene con el proyecto: el reinicio de la demo la vuelve a cargar

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;
}
