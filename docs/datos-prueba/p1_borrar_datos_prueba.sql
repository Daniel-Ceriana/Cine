-- =====================================================================
-- Borra los datos de prueba de P1 (los que carga p1_cargar_datos_prueba.sql).
-- Ejecutar completo en Supabase > SQL Editor. Solo toca lo que tiene ids a1000000-... y la sala de prueba;
-- también borra las compras que alguien haya hecho sobre esas funciones mientras probaba.
-- =====================================================================

do $$
declare
  v_sala constant uuid := 'a1000000-0000-4000-8000-000000000100';
  v_ids  constant uuid[] := array[
    'a1000000-0000-4000-8000-000000000001', 'a1000000-0000-4000-8000-000000000002',
    'a1000000-0000-4000-8000-000000000003', 'a1000000-0000-4000-8000-000000000004',
    'a1000000-0000-4000-8000-000000000005', 'a1000000-0000-4000-8000-000000000006',
    'a1000000-0000-4000-8000-000000000007', 'a1000000-0000-4000-8000-000000000008',
    'a1000000-0000-4000-8000-000000000009', 'a1000000-0000-4000-8000-00000000000a'
  ]::uuid[];
begin
  delete from compras
   where funcion_id in (select id from funciones where sala_id = v_sala or pelicula_id = any (v_ids));
  delete from funciones where sala_id = v_sala or pelicula_id = any (v_ids);
  delete from peliculas where id = any (v_ids);
  delete from salas where id = v_sala;
  -- las 15 cuentas de prueba (profiles y reseñas se borran en cascada)
  delete from auth.users
   where id in (select ('a1000000-0000-4000-8000-' || lpad(to_hex(512 + n), 12, '0'))::uuid
                  from generate_series(1, 15) n);
  -- las 4 cuentas de acceso rápido (identidades, profiles, puntos, crédito y notificaciones en cascada)
  delete from auth.users
   where id in ('a1000000-0000-4000-8000-000000000301', 'a1000000-0000-4000-8000-000000000302',
                'a1000000-0000-4000-8000-000000000303', 'a1000000-0000-4000-8000-000000000304');
  delete from compras where usuario_id is null and email like 'rapido-%@example.com';
end $$;
