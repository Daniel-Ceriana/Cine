import type { MigrationInterface, QueryRunner } from 'typeorm';

const SIN_ELEGIR = '{"productos": [], "combos": [], "usar_puntos": false, "puntos_a_mano": null, "usar_credito": false}';

// P5e: las butacas se reservan antes de saber quién compra, y la reserva guarda lo elegido para poder retomarla.
export class CompraNueva1798502400000 implements MigrationInterface {
  name = 'CompraNueva1798502400000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('alter table compras alter column email drop not null, alter column nombre drop not null');
    // Se afloja solo para las reservas: una compra pagada sigue teniendo siempre a quién
    await queryRunner.query(`alter table compras add constraint compras_pagada_con_datos
      check (estado <> 'pagada' or (email is not null and nombre is not null))`);
    await queryRunner.query(`alter table compras
      add column eleccion jsonb not null default '${SIN_ELEGIR}',
      add column descuento_2x1 numeric(12,2) not null default 0 check (descuento_2x1 >= 0)`);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    // Las reservas sin datos no entran en la tabla vieja. Son compras a medio hacer: no se pierde ninguna venta
    await queryRunner.query('delete from compras where email is null or nombre is null');
    await queryRunner.query('alter table compras drop column eleccion, drop column descuento_2x1');
    await queryRunner.query('alter table compras drop constraint compras_pagada_con_datos');
    await queryRunner.query('alter table compras alter column email set not null, alter column nombre set not null');
  }
}
