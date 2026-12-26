import type { IdiomaFuncion } from '@picture-house/compartido';
import { Column, CreateDateColumn, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import { numerico } from '../base-de-datos/transformadores.js';
import { PeliculaEntidad } from '../peliculas/pelicula.entity.js';
import { SalaEntidad } from '../salas/sala.entity.js';

@Entity('funciones')
export class FuncionEntidad {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'pelicula_id', type: 'uuid' })
  peliculaId!: string;

  @Column({ name: 'sala_id', type: 'uuid' })
  salaId!: string;

  // Relación muchos a uno: muchas funciones son de UNA película. @JoinColumn dice en qué columna está la referencia.
  // Es la misma columna que `peliculaId` de arriba: el id está siempre; la película completa, solo si se la pide con
  // `relations`. La relación va en un solo sentido (la película no tiene una lista de funciones): si se necesitan, se buscan
  // por peliculaId, y así nadie carga miles de filas por descuido.
  @ManyToOne(() => PeliculaEntidad)
  @JoinColumn({ name: 'pelicula_id' })
  pelicula!: PeliculaEntidad;

  @ManyToOne(() => SalaEntidad)
  @JoinColumn({ name: 'sala_id' })
  sala!: SalaEntidad;

  @Column({ type: 'timestamptz' })
  inicio!: Date;

  @Column({ name: 'fin_bloqueo', type: 'timestamptz' })
  finBloqueo!: Date;

  @Column({ type: 'varchar' })
  idioma!: IdiomaFuncion;

  @Column({ name: 'precio_base', type: 'numeric', precision: 12, scale: 2, transformer: numerico })
  precioBase!: number;

  @Column({ name: 'con_preventa', type: 'boolean' })
  conPreventa!: boolean;

  @Column({ name: 'serie_id', type: 'uuid', nullable: true })
  serieId!: string | null;

  @Column({ type: 'boolean', default: true })
  activa!: boolean;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;
}
