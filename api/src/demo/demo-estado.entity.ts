import { Column, Entity, PrimaryColumn } from 'typeorm';

// Una sola fila (id = 1). Está en la base y no solo en memoria porque Render apaga el servidor: al despertar hay que saber de
// cuándo son los datos.
@Entity('demo_estado')
export class DemoEstado {
  @PrimaryColumn({ type: 'int' })
  id!: number;

  // Para qué día se calcularon las fechas de las funciones, 'YYYY-MM-DD'
  @Column({ name: 'dia_datos', type: 'date' })
  diaDatos!: string;

  @Column({ name: 'reiniciada_at', type: 'timestamptz' })
  reiniciadaAt!: Date;

  // null = nadie cambió nada desde el último reinicio
  @Column({ name: 'primer_cambio_at', type: 'timestamptz', nullable: true })
  primerCambioAt!: Date | null;
}
