import { Column, CreateDateColumn, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import { numerico } from '../base-de-datos/transformadores.js';
import { FuncionEntidad } from '../funciones/funcion.entity.js';

// Solo las columnas que se usan hasta ahora (cancelar funciones y ver la ocupación). P5e suma las demás.
@Entity('compras')
export class Compra {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'funcion_id', type: 'uuid' })
  funcionId!: string;

  @ManyToOne(() => FuncionEntidad)
  @JoinColumn({ name: 'funcion_id' })
  funcion!: FuncionEntidad;

  @Column({ name: 'usuario_id', type: 'uuid', nullable: true })
  usuarioId!: string | null; // null = compró sin cuenta

  @Column({ type: 'varchar' })
  email!: string;

  @Column({ type: 'varchar' })
  nombre!: string;

  @Column({ type: 'varchar' })
  codigo!: string;

  @Column({ type: 'varchar', default: 'pendiente' })
  estado!: 'pendiente' | 'pagada' | 'cancelada' | 'vencida';

  @Column({ name: 'expira_at', type: 'timestamptz' })
  expiraAt!: Date;

  @Column({ type: 'numeric', precision: 12, scale: 2, transformer: numerico })
  subtotal!: number;

  @Column({ type: 'numeric', precision: 12, scale: 2, transformer: numerico })
  total!: number;

  @Column({ name: 'candy_subtotal', type: 'numeric', precision: 12, scale: 2, default: 0, transformer: numerico })
  candySubtotal!: number;

  @Column({ name: 'candy_descuento', type: 'numeric', precision: 12, scale: 2, default: 0, transformer: numerico })
  candyDescuento!: number;

  @Column({ name: 'puntos_usados', type: 'int', default: 0 })
  puntosUsados!: number;

  @Column({ name: 'credito_usado', type: 'numeric', precision: 12, scale: 2, default: 0, transformer: numerico })
  creditoUsado!: number;

  @Column({ name: 'pagada_at', type: 'timestamptz', nullable: true })
  pagadaAt!: Date | null;

  @Column({ name: 'cancelada_at', type: 'timestamptz', nullable: true })
  canceladaAt!: Date | null;

  @Column({ name: 'cancelada_motivo', type: 'varchar', nullable: true })
  canceladaMotivo!: 'cliente' | 'cine' | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;
}
