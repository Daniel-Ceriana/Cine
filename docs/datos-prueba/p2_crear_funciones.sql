-- =====================================================================
-- Datos de prueba · P2 (compra): funciones en todas las salas para los próximos 10 días
-- Ejecutar completo en Supabase > SQL Editor. Se puede ejecutar cuantas veces haga falta: completa los días que faltan y no
-- toca las funciones que ya existen ni las compras hechas (si la sala está ocupada en ese horario, saltea esa función).
--
-- Necesita las películas de p1_cargar_datos_prueba.sql.
--   Sala 1 (2D, $ 5.000)   14:00 Pochoclo Galáctico · 17:00 El Último Proyector · 20:00 Noche de Estreno (+13) · 22:30 La Sala Vacía (+18)
--   Sala 2 (3D, $ 6.500)   15:00 Rollo Perdido · 18:00 Butaca 14 (+13) · 21:00 El Último Proyector
--   Sala 3 (4D, $ 8.000)   16:00 Pochoclo Galáctico · 19:00 Butaca 14 (+13) · 22:00 Rollo Perdido
--   Sala 4 (5D, $ 9.500)   14:00 Cortina Roja (con preventa) · 17:30 Noche de Estreno (+13) · 20:30 El Último Proyector
--
-- No crea funciones que ya pasaron ni anteriores al estreno de la película.
-- Cómo se reconocen: su serie_id sale de md5('prueba-p2-sala-hora'). Para sacarlas: p2_borrar_funciones.sql
-- =====================================================================

do $$
declare
  v_tz      constant text := 'America/Argentina/Buenos_Aires';
  v_dias    constant int  := 10;
  v_hoy     date := (now() at time zone v_tz)::date;
  v_inicio  timestamptz;
  v_creadas int := 0;
  v_salteadas int := 0;
  r         record;
begin
  for r in
    select g.sala, g.hora, g.idioma, g.precio, g.con_preventa,
           s.id as sala_id, p.id as pelicula_id, p.fecha_estreno::date as estreno, d.dia
      from (values
        (1, time '14:00', 6, 'castellano',  5000, false),
        (1, time '17:00', 1, 'castellano',  5000, false),
        (1, time '20:00', 2, 'subtitulada', 5000, false),
        (1, time '22:30', 3, 'subtitulada', 5000, false),
        (2, time '15:00', 4, 'castellano',  6500, false),
        (2, time '18:00', 5, 'subtitulada', 6500, false),
        (2, time '21:00', 1, 'subtitulada', 6500, false),
        (3, time '16:00', 6, 'castellano',  8000, false),
        (3, time '19:00', 5, 'castellano',  8000, false),
        (3, time '22:00', 4, 'subtitulada', 8000, false),
        (4, time '14:00', 7, 'castellano',  9500, true),
        (4, time '17:30', 2, 'castellano',  9500, false),
        (4, time '20:30', 1, 'castellano',  9500, false)
      ) as g (sala, hora, peli, idioma, precio, con_preventa)
      join salas s     on s.numero = g.sala and s.activa
      join peliculas p on p.id = ('a1000000-0000-4000-8000-' || lpad(g.peli::text, 12, '0'))::uuid
     cross join (select v_hoy + n as dia from generate_series(0, v_dias - 1) n) d
     order by d.dia, g.sala, g.hora
  loop
    v_inicio := (r.dia + r.hora) at time zone v_tz;
    continue when v_inicio <= now() or r.dia < r.estreno;

    begin
      insert into funciones (pelicula_id, sala_id, inicio, idioma, precio_base, con_preventa, serie_id)
      values (r.pelicula_id, r.sala_id, v_inicio, r.idioma, r.precio, r.con_preventa,
              md5('prueba-p2-' || r.sala || '-' || r.hora)::uuid);
      v_creadas := v_creadas + 1;
    exception when exclusion_violation then
      v_salteadas := v_salteadas + 1;  -- la sala ya tiene una función en ese horario
    end;
  end loop;

  raise notice 'Funciones creadas: %. Salteadas por sala ocupada: %.', v_creadas, v_salteadas;
end $$;

-- Verificación: cuántas funciones de prueba hay por día desde ahora
select (inicio at time zone 'America/Argentina/Buenos_Aires')::date as dia, count(*) as funciones
  from funciones f
  join salas s on s.id = f.sala_id
 where f.activa
   and f.inicio > now()
   and f.serie_id = md5('prueba-p2-' || s.numero || '-' || (f.inicio at time zone 'America/Argentina/Buenos_Aires')::time)::uuid
 group by 1
 order by 1;
