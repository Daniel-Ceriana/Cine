import type { MigrationInterface, QueryRunner } from 'typeorm';

const ENTIDADES = [
  'funcion', 'pelicula', 'sala', 'producto', 'categoria', 'combo', 'combo_productos',
  'cupon', 'recompensa', 'configuracion', 'empleado', 'compra',
];

// P5c: la galería de imágenes aprobadas. Una película solo puede usar una dirección que esté en esta tabla.
export class Imagenes1798329600000 implements MigrationInterface {
  name = 'Imagenes1798329600000';

  async up(queryRunner: QueryRunner): Promise<void> {
    // public_id: el nombre en Cloudinary, para poder borrarla. null = la imagen no está en Cloudinary (datos de prueba)
    await queryRunner.query(`create table imagenes (
      id         uuid primary key default gen_random_uuid(),
      url        varchar(500) not null constraint imagenes_url_unica unique,
      public_id  varchar(255),
      nombre     varchar(150) not null check (length(trim(nombre)) > 0),
      carpeta    varchar(20) not null check (carpeta in ('peliculas', 'productos', 'combos')),
      created_at timestamptz not null default now()
    )`);
    await queryRunner.query(`create index imagenes_carpeta_idx on imagenes (carpeta, created_at desc)`);

    // El log acepta una entidad más: 'imagen'
    await this.cambiarEntidades(queryRunner, [...ENTIDADES, 'imagen']);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`delete from log_actividad where entidad = 'imagen'`);
    await this.cambiarEntidades(queryRunner, ENTIDADES);
    await queryRunner.query('drop table if exists imagenes');
  }

  // Un check no se edita: se saca y se vuelve a crear con la lista nueva
  private async cambiarEntidades(queryRunner: QueryRunner, valores: string[]): Promise<void> {
    const lista = valores.map((v) => `'${v}'`).join(', ');
    await queryRunner.query('alter table log_actividad drop constraint log_actividad_entidad_valida');
    await queryRunner.query(
      `alter table log_actividad add constraint log_actividad_entidad_valida check (entidad in (${lista}))`,
    );
  }
}
