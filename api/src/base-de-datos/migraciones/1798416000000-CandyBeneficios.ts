import type { MigrationInterface, QueryRunner } from 'typeorm';

const ENTIDADES = [
  'funcion', 'pelicula', 'sala', 'producto', 'categoria', 'combo', 'combo_productos',
  'cupon', 'recompensa', 'configuracion', 'empleado', 'compra', 'imagen',
];

// P5d: combos solo de comida, promociones 2x1 y los dos beneficios que ninguna pantalla crea.
export class CandyBeneficios1798416000000 implements MigrationInterface {
  name = 'CandyBeneficios1798416000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    // Los combos ya no traen entradas (decidido en P2)
    await queryRunner.query('alter table combos drop column cantidad_entradas');
    await queryRunner.query('alter table compra_combos drop column cantidad_entradas');

    // Una fila por día de la semana, siempre las 7: el admin las prende y las apaga, no las crea ni las borra. Así no puede
    // haber dos promociones que se pisen. 0 = domingo ... 6 = sábado, como getDay() de JavaScript.
    await queryRunner.query(`create table promociones_2x1 (
      dia_semana smallint primary key check (dia_semana between 0 and 6),
      activa     boolean not null default false
    )`);
    await queryRunner.query('insert into promociones_2x1 (dia_semana) select generate_series(0, 6)');

    // El cupón de primera compra y el canje de la entrada son únicos y existen siempre: el admin solo los modifica
    await queryRunner.query(`insert into cupones (nombre, tipo, porcentaje) values ('Primera compra', 'primera_compra', 20)
      on conflict do nothing`);
    await queryRunner.query(`insert into recompensas (nombre, tipo, costo_puntos) values ('Entrada', 'entrada', 5000)
      on conflict do nothing`);

    await this.cambiarEntidades(queryRunner, [...ENTIDADES, 'promocion']);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`delete from log_actividad where entidad = 'promocion'`);
    await this.cambiarEntidades(queryRunner, ENTIDADES);
    await queryRunner.query('drop table if exists promociones_2x1');
    // Cuántas entradas traía cada uno se perdió: vuelven con 1, el mínimo que aceptaba la columna
    for (const tabla of ['combos', 'compra_combos']) {
      await queryRunner.query(
        `alter table ${tabla} add column cantidad_entradas int not null default 1 check (cantidad_entradas >= 1)`,
      );
      await queryRunner.query(`alter table ${tabla} alter column cantidad_entradas drop default`);
    }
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
