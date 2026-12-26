import type { EleccionCompra } from '@picture-house/compartido';
import { Column, CreateDateColumn, Entity, JoinColumn, ManyToOne, OneToMany, PrimaryGeneratedColumn } from 'typeorm';
import { numerico } from '../base-de-datos/transformadores.js';
import { FuncionEntidad } from '../funciones/funcion.entity.js';
import { CompraButaca } from './compra-butaca.entity.js';
import { CompraCombo } from './compra-combo.entity.js';
import { CompraItemEntidad } from './compra-item.entity.js';

// Una reserva y una compra son la MISMA fila: nace 'pendiente' con un vencimiento y, al pagar, pasa a 'pagada'.
// Una pendiente vencida no cambia de estado sola (nadie está mirando el reloj): se la trata como vencida comparando `expiraAt`.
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

  // null mientras quien compra sin cuenta no llegó al pago. En una pagada están siempre (lo exige la base)
  @Column({ type: 'varchar', nullable: true })
  email!: string | null;

  @Column({ type: 'varchar', nullable: true })
  nombre!: string | null;

  @Column({ type: 'varchar' })
  codigo!: string;

  @Column({ type: 'varchar', default: 'pendiente' })
  estado!: 'pendiente' | 'pagada' | 'cancelada' | 'vencida';

  @Column({ name: 'expira_at', type: 'timestamptz' })
  expiraAt!: Date;

  // Lo elegido además de las butacas, mientras está pendiente. Es un JSON y no filas en compra_items porque todavía no tiene
  // precio: los renglones, con su precio, se escriben al pagar.
  @Column({ type: 'jsonb' })
  eleccion!: EleccionCompra;

  @Column({ name: 'mayor_declarado', type: 'boolean', default: false })
  mayorDeclarado!: boolean;

  @Column({ name: 'precio_entrada', type: 'numeric', precision: 12, scale: 2, nullable: true, transformer: numerico })
  precioEntrada!: number | null;

  @Column({ type: 'numeric', precision: 12, scale: 2, transformer: numerico })
  subtotal!: number;

  @Column({ name: 'descuento_2x1', type: 'numeric', precision: 12, scale: 2, default: 0, transformer: numerico })
  descuento2x1!: number;

  @Column({ type: 'numeric', precision: 12, scale: 2, default: 0, transformer: numerico })
  descuento!: number; // el del cupón

  // El cupón se puede modificar o borrar después: la compra guarda cómo era al usarlo
  @Column({ name: 'cupon_id', type: 'uuid', nullable: true })
  cuponId!: string | null;

  @Column({ name: 'cupon_nombre', type: 'varchar', nullable: true })
  cuponNombre!: string | null;

  @Column({ name: 'cupon_porcentaje', type: 'numeric', precision: 5, scale: 2, nullable: true, transformer: numerico })
  cuponPorcentaje!: number | null;

  @Column({ type: 'numeric', precision: 12, scale: 2, transformer: numerico })
  total!: number;

  @Column({ name: 'tiene_candy', type: 'boolean', default: false })
  tieneCandy!: boolean;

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

  @Column({ name: 'entrada_validada_at', type: 'timestamptz', nullable: true })
  entradaValidadaAt!: Date | null;

  @Column({ name: 'entrada_validada_por', type: 'uuid', nullable: true })
  entradaValidadaPor!: string | null; // null también si la cuenta se borró

  @Column({ name: 'candy_entregado_at', type: 'timestamptz', nullable: true })
  candyEntregadoAt!: Date | null;

  @Column({ name: 'candy_entregado_por', type: 'uuid', nullable: true })
  candyEntregadoPor!: string | null;

  @Column({ name: 'cancelada_at', type: 'timestamptz', nullable: true })
  canceladaAt!: Date | null;

  @Column({ name: 'cancelada_motivo', type: 'varchar', nullable: true })
  canceladaMotivo!: 'cliente' | 'cine' | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @OneToMany(() => CompraButaca, (b) => b.compra)
  butacas!: CompraButaca[];

  @OneToMany(() => CompraItemEntidad, (i) => i.compra)
  items!: CompraItemEntidad[];

  @OneToMany(() => CompraCombo, (c) => c.compra)
  combos!: CompraCombo[];
}
