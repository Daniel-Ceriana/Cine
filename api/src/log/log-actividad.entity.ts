import type { AccionLog, EntidadLog, Rol } from '@picture-house/compartido';
import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn } from 'typeorm';

// Una entidad de TypeORM es una clase que representa una tabla: cada propiedad con @Column es una columna.
// La tabla la crea la migración (no la entidad): acá solo se describe para poder leerla y escribirla desde Nest.
// Los nombres de columna se ponen explícitos porque en la base van en snake_case.
@Entity('log_actividad')
export class LogActividad {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  // null si la cuenta se borró después (on delete set null): por eso se guardan también el nombre y el rol
  @Column({ name: 'usuario_id', type: 'uuid', nullable: true })
  usuarioId!: string | null;

  @Column({ name: 'usuario_nombre', type: 'varchar' })
  usuarioNombre!: string;

  @Column({ name: 'usuario_rol', type: 'varchar' })
  usuarioRol!: Rol;

  @Column({ type: 'varchar' })
  accion!: AccionLog;

  @Column({ type: 'varchar' })
  entidad!: EntidadLog;

  @Column({ name: 'entidad_id', type: 'varchar', nullable: true })
  entidadId!: string | null;

  @Column({ type: 'varchar' })
  descripcion!: string;

  // Qué cambió (antes/después), los datos de lo creado, etc. Misma forma que DetalleLog en la web
  @Column({ type: 'jsonb', nullable: true })
  detalle!: Record<string, unknown> | null;
}
