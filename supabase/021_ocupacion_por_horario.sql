-- =====================================================================
-- 021 - Ocupación por día de la semana y horario (gráfico del admin)
-- Ejecutar completo en Supabase > SQL Editor, DESPUÉS de 020. Se puede repetir sin romper nada.
--
-- ocupacion_horarios(desde, hasta): una fila por cada día de la semana y hora en que hubo funciones.
--  * Solo cuentan las funciones activas QUE YA EMPEZARON: las que todavía están a la venta bajarían el promedio.
--  * vendidas  = butacas vendidas (las de compras canceladas quedan 'liberada' y no cuentan).
--  * capacidad = butacas de una sala por la cantidad de funciones (todas las salas tienen el mismo plano: tabla butacas).
--  * La hora es la de inicio, sin los minutos: 19:00, 19:30 y 19:45 cuentan juntas como 19.
--  * No toca tablas ni datos.
--
-- Si alguna vez se vuelve a ejecutar 019, hay que ejecutar este de nuevo: 019 saca el permiso de toda función que no
-- esté en su lista.
-- =====================================================================

create or replace function ocupacion_horarios(p_desde date, p_hasta date)
returns table (
  dia_semana int,     -- 1 = lunes ... 7 = domingo
  hora       int,     -- 0 a 23, hora argentina
  funciones  bigint,
  vendidas   bigint,
  capacidad  bigint
)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
declare
  v_zona    constant text := 'America/Argentina/Buenos_Aires';
  v_butacas bigint;
begin
  perform exigir_admin();

  if p_desde is null or p_hasta is null or p_desde > p_hasta then
    raise exception 'El rango de fechas no es válido';
  end if;

  select count(*) into v_butacas from butacas;

  return query
  with por_funcion as (
    -- cada función con sus butacas vendidas (0 si no vendió ninguna)
    select f.id,
           f.inicio at time zone v_zona as inicio_ar,
           count(cb.id)                 as butacas_vendidas
      from funciones f
      left join compra_butacas cb on cb.funcion_id = f.id and cb.estado = 'vendida'
     where f.activa
       and f.inicio <= now()
       and (f.inicio at time zone v_zona)::date between p_desde and p_hasta
     group by f.id, f.inicio
  )
  select extract(isodow from pf.inicio_ar)::int,
         extract(hour from pf.inicio_ar)::int,
         count(*)::bigint,
         sum(pf.butacas_vendidas)::bigint,
         (count(*) * v_butacas)::bigint
    from por_funcion pf
   group by 1, 2
   order by 1, 2;
end;
$$;

-- Permisos, como en 019: hace falta sesión, y exigir_admin() controla el rol por dentro
revoke execute on function ocupacion_horarios(date, date) from public, anon, authenticated;
grant execute on function ocupacion_horarios(date, date) to authenticated;

-- Que la API de Supabase vea la función nueva enseguida
notify pgrst, 'reload schema';

-- Verificación: tiene que devolver una fila con security_definer = true
select proname, prosecdef as security_definer from pg_proc where proname = 'ocupacion_horarios';
