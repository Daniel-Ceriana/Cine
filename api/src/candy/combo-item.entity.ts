import type { Relation } from 'typeorm';
import { Column, Entity, JoinColumn, ManyToOne, PrimaryColumn } from 'typeorm';
import { ComboEntidad } from './combo.entity.js';
import { ProductoEntidad } from './producto.entity.js';

// Un renglón de un combo: qué producto y cuántas unidades. Entre películas y géneros alcanza con @ManyToMany porque la tabla
// intermedia solo une; esta además guarda la cantidad, y para eso necesita su propia entidad.
@Entity('combo_items')
export class ComboItemEntidad {
  // Dos @PrimaryColumn = clave compuesta: el par combo + producto identifica al renglón y no se puede repetir
  @PrimaryColumn({ name: 'combo_id', type: 'uuid' })
  comboId!: string;

  @PrimaryColumn({ name: 'producto_id', type: 'uuid' })
  productoId!: string;

  @Column({ type: 'int' })
  cantidad!: number;

  // Relation<> es solo para TypeScript: este archivo y combo.entity.ts se importan entre sí, y con módulos ES el tipo directo
  // se leería antes de que la clase exista
  @ManyToOne(() => ComboEntidad, (combo) => combo.items)
  @JoinColumn({ name: 'combo_id' })
  combo!: Relation<ComboEntidad>;

  @ManyToOne(() => ProductoEntidad)
  @JoinColumn({ name: 'producto_id' })
  producto!: ProductoEntidad;
}
