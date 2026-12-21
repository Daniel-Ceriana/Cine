-- =====================================================================
-- Borra las funciones que carga p2_crear_funciones.sql Y LAS COMPRAS hechas sobre ellas mientras se probaba.
-- Ejecutar completo en Supabase > SQL Editor. No toca películas, salas ni otras funciones.
-- =====================================================================
do $$
declare
  v_series uuid[] := array(
    select md5('prueba-p2-' || s.sala || '-' || s.hora)::uuid
      from (values
        (1, time '14:00'), (1, time '17:00'), (1, time '20:00'), (1, time '22:30'),
        (2, time '15:00'), (2, time '18:00'), (2, time '21:00'),
        (3, time '16:00'), (3, time '19:00'), (3, time '22:00'),
        (4, time '14:00'), (4, time '17:30'), (4, time '20:30')
      ) as s (sala, hora)
  );
begin
  delete from compras where funcion_id in (select id from funciones where serie_id = any (v_series));
  delete from funciones where serie_id = any (v_series);
end $$;
