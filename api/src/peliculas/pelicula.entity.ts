import { Column, CreateDateColumn, Entity, JoinTable, ManyToMany, PrimaryGeneratedColumn } from 'typeorm';
import { numerico } from '../base-de-datos/transformadores.js';
import { GeneroEntidad } from './genero.entity.js';

@Entity('peliculas')
export class PeliculaEntidad {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'varchar' })
  nombre!: string;

  @Column({ type: 'varchar' })
  sinopsis!: string;

  @Column({ name: 'imagen_url', type: 'varchar' })
  imagenUrl!: string;

  @Column({ name: 'duracion_minutos', type: 'int' })
  duracionMinutos!: number;

  @Column({ name: 'restriccion_edad', type: 'int' })
  restriccionEdad!: number;

  @Column({ name: 'fecha_estreno', type: 'date' })
  fechaEstreno!: string; // 'YYYY-MM-DD'

  @Column({ type: 'boolean' })
  activa!: boolean;

  @Column({ type: 'boolean' })
  destacada!: boolean;

  @Column({ name: 'precio_preventa', type: 'numeric', precision: 12, scale: 2, transformer: numerico })
  precioPreventa!: number;

  @Column({ name: 'dias_preventa', type: 'int' })
  diasPreventa!: number;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  // Relación muchos a muchos: una película tiene varios géneros y un género, varias películas. Eso no entra en una columna:
  // hace falta una tabla intermedia, y @JoinTable dice cuál es y cómo se llaman sus columnas.
  // La relación NO se trae sola: hay que pedirla con `relations: { generos: true }`. Al guardar con save(), TypeORM compara
  // la lista con lo que hay en la tabla intermedia y agrega o borra solo las diferencias.
  @ManyToMany(() => GeneroEntidad)
  @JoinTable({
    name: 'pelicula_generos',
    joinColumn: { name: 'pelicula_id' },
    inverseJoinColumn: { name: 'genero_id' },
  })
  generos!: GeneroEntidad[];
}
