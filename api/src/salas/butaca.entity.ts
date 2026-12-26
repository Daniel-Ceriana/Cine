import { Column, Entity, PrimaryColumn } from 'typeorm';

// El plano del cine: igual para todas las salas, y ninguna pantalla lo cambia
@Entity('butacas')
export class ButacaEntidad {
  @PrimaryColumn({ type: 'varchar' })
  codigo!: string; // 'A6'

  @Column({ type: 'varchar' })
  fila!: string;

  @Column({ type: 'smallint' })
  bloque!: number; // 1 a 3, de izquierda a derecha

  @Column({ type: 'smallint' })
  numero!: number;

  @Column({ type: 'varchar' })
  tipo!: 'normal' | 'accesible' | 'vip';
}
