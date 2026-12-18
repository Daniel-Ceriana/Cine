-- =====================================================================
-- 020 - Crear funciones en varios días Y varios horarios de una vez
-- Ejecutar completo en Supabase > SQL Editor, DESPUÉS de 019. Se puede repetir sin romper nada.
--
--  * crear_funciones (009) acepta una sola hora. Esta recibe una lista: crea una función por cada día y horario.
--  * Todo o nada: si alguna no tiene sala libre, no se crea ninguna y el error dice cuáles fallaron.
--  * Cada horario queda como una serie propia: "Esta y las siguientes" modifica, por ejemplo, todas las de las 19:30.
--  * No toca tablas ni datos. crear_funciones queda como está, porque la usa la versión ya publicada de la app.
--
-- Si alguna vez se vuelve a ejecutar 019, hay que ejecutar este de nuevo: 019 saca el permiso de toda función que no
-- esté en su lista.
-- =====================================================================

create or replace function crear_funciones_horarios(
  p_pelicula_id     uuid,
  p_fechas          date[],
  p_horas           time[],
  p_formato         text,
  p_idioma          text,
  p_precio_base     numeric,
  p_con_preventa    boolean default false
)
returns int
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_zona     constant text := 'America/Argentina/Buenos_Aires';
  v_hora     time;
  v_fecha    date;
  v_serie    uuid;
  v_inicio   timestamptz;
  v_creadas  int := 0;
  v_fallidas text[] := '{}';
begin
  perform exigir_admin();

  if coalesce(array_length(p_fechas, 1), 0) = 0 or coalesce(array_length(p_horas, 1), 0) = 0 then
    raise exception 'Falta indicar al menos un día y un horario';
  end if;
  if not exists (select 1 from salas where activa and formato = p_formato) then
    raise exception 'No hay salas activas de formato %', p_formato;
  end if;

  -- distinct: un día o un horario repetido en la lista no crea la función dos veces
  for v_hora in select distinct h from unnest(p_horas) h order by h loop
    v_serie := gen_random_uuid();

    for v_fecha in select distinct f from unnest(p_fechas) f order by f loop
      v_inicio := (v_fecha + v_hora) at time zone v_zona;

      if v_inicio <= now() then
        raise exception 'La función del % ya pasó', to_char(v_inicio at time zone v_zona, 'DD/MM/YYYY HH24:MI');
      end if;

      -- colocar_funcion valida el estreno y la preventa, y busca una sala libre del formato pedido
      if colocar_funcion(null, v_serie, p_pelicula_id, v_inicio, p_formato, p_idioma,
                         p_precio_base, coalesce(p_con_preventa, false), null) then
        v_creadas := v_creadas + 1;
      else
        v_fallidas := v_fallidas || to_char(v_inicio at time zone v_zona, 'DD/MM HH24:MI');
      end if;
    end loop;
  end loop;

  -- el error deshace todo lo que se haya insertado en esta llamada
  if array_length(v_fallidas, 1) > 0 then
    raise exception 'No hay sala % libre para: %. No se creó ninguna función.', p_formato, array_to_string(v_fallidas, ', ');
  end if;

  return v_creadas;
end;
$$;

-- Permisos, como en 019: hace falta sesión, y exigir_admin() controla el rol por dentro
revoke execute on function crear_funciones_horarios(uuid, date[], time[], text, text, numeric, boolean) from public, anon, authenticated;
grant execute on function crear_funciones_horarios(uuid, date[], time[], text, text, numeric, boolean) to authenticated;

-- Que la API de Supabase vea la función nueva enseguida
notify pgrst, 'reload schema';

-- Verificación: tiene que devolver una fila con security_definer = true
select proname, prosecdef as security_definer from pg_proc where proname = 'crear_funciones_horarios';
