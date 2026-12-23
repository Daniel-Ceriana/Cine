import type { MigrationInterface, QueryRunner } from 'typeorm';

// P5b: la tabla de sesiones y la columna que distingue las cuentas demo y la del propietario.
export class Cuentas1798070400000 implements MigrationInterface {
  name = 'Cuentas1798070400000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`alter table usuarios
      add column tipo varchar(12) not null default 'normal'
        check (tipo in ('normal', 'demo', 'propietario'))`);
    // Índices únicos PARCIALES: solo miran las filas que cumplen el where.
    // Una cuenta demo por rol (el botón "Admin" tiene que llevar siempre a la misma) y un solo propietario.
    await queryRunner.query(`create unique index usuarios_demo_unica_por_rol on usuarios (rol) where tipo = 'demo'`);
    await queryRunner.query(
      `create unique index usuarios_propietario_unico on usuarios (tipo) where tipo = 'propietario'`,
    );

    // Una fila por dispositivo donde alguien inició sesión. Cerrar sesión = borrar la fila.
    // Del token largo se guarda solo el hash SHA-256 (64 letras): con una copia de la base no se puede entrar.
    await queryRunner.query(`create table sesiones (
      id                  uuid primary key default gen_random_uuid(),
      usuario_id          uuid not null references usuarios (id) on delete cascade,
      token_hash          char(64) not null,
      token_anterior_hash char(64),
      rotada_at           timestamptz not null default now(),
      vence_at            timestamptz not null,
      created_at          timestamptz not null default now()
    )`);
    await queryRunner.query(`create index sesiones_usuario_idx on sesiones (usuario_id)`);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('drop table if exists sesiones');
    await queryRunner.query('drop index if exists usuarios_propietario_unico');
    await queryRunner.query('drop index if exists usuarios_demo_unica_por_rol');
    await queryRunner.query('alter table usuarios drop column if exists tipo');
  }
}
