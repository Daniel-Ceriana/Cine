import { Column, Entity, PrimaryColumn } from 'typeorm';

// Una fila por día de la semana (0 = domingo ... 6 = sábado). Las 7 las crea la migración
@Entity('promociones_2x1')
export class Promocion2x1Entidad {
  @PrimaryColumn({ name: 'dia_semana', type: 'smallint' })
  diaSemana!: number;

  @Column({ type: 'boolean' })
  activa!: boolean;
}
