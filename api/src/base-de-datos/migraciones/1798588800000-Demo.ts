import type { MigrationInterface, QueryRunner } from 'typeorm';

// P5g: el estado de la demo pública y qué imágenes vienen con el proyecto.
export class Demo1798588800000 implements MigrationInterface {
  name = 'Demo1798588800000';

  async up(queryRunner: QueryRunner): Promise<void> {
    // El check deja una sola fila posible
    await queryRunner.query(`create table demo_estado (
      id               integer primary key default 1 check (id = 1),
      dia_datos        date not null,
      reiniciada_at    timestamptz not null,
      primer_cambio_at timestamptz
    )`);

    // Las base se vuelven a cargar en cada reinicio; las que subió el propietario quedan. Hasta ahora se distinguían por el
    // public_id, pero las base también pasaron a Cloudinary.
    await queryRunner.query('alter table imagenes add column base boolean not null default false');
    await queryRunner.query('update imagenes set base = true where public_id is null');
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('alter table imagenes drop column if exists base');
    await queryRunner.query('drop table if exists demo_estado');
  }
}
