import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';

@Entity('generos')
export class GeneroEntidad {
  @PrimaryGeneratedColumn('identity', { generatedIdentity: 'BY DEFAULT' })
  id!: number;

  @Column({ type: 'varchar' })
  nombre!: string;
}
