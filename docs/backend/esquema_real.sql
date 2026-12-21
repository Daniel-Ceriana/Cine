-- =====================================================================
-- P4 · Esquema REAL de la base (solo lectura: no cambia nada ni muestra datos de usuarios)
-- Ejecutar en Supabase > SQL Editor. Devuelve UNA celda con todo: copiarla y guardarla en docs/backend/esquema_real.json
-- Sirve para comparar la base con los scripts de supabase/ antes de diseñar el modelo nuevo.
-- =====================================================================
select jsonb_pretty(jsonb_build_object(
  'columnas', (
    select jsonb_object_agg(tabla, cols) from (
      select c.table_name as tabla,
             jsonb_agg(c.column_name || ' ' || c.udt_name
                       || case when c.is_nullable = 'NO' then ' not null' else '' end
                       || coalesce(' default ' || c.column_default, '') order by c.ordinal_position) as cols
        from information_schema.columns c
       where c.table_schema = 'public'
       group by c.table_name) t),
  'restricciones', (
    select jsonb_object_agg(tabla, defs) from (
      select k.conrelid::regclass::text as tabla, jsonb_agg(k.conname || ': ' || pg_get_constraintdef(k.oid) order by k.conname) as defs
        from pg_constraint k join pg_namespace n on n.oid = k.connamespace
       where n.nspname = 'public' and k.conrelid <> 0
       group by k.conrelid) t),
  'indices', (select jsonb_agg(indexdef order by tablename, indexname) from pg_indexes where schemaname = 'public'),
  'enums', (
    select jsonb_object_agg(nombre, valores) from (
      select t.typname as nombre, jsonb_agg(e.enumlabel order by e.enumsortorder) as valores
        from pg_type t join pg_enum e on e.enumtypid = t.oid join pg_namespace n on n.oid = t.typnamespace
       where n.nspname = 'public' group by t.typname) x),
  'funciones', (
    select jsonb_agg(p.oid::regprocedure::text order by p.proname)
      from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public' and p.prokind = 'f'
       and not exists (select 1 from pg_depend d where d.objid = p.oid and d.deptype = 'e')),
  'triggers', (
    select jsonb_agg(pg_get_triggerdef(t.oid) order by t.tgname)
      from pg_trigger t join pg_class c on c.oid = t.tgrelid join pg_namespace n on n.oid = c.relnamespace
     where n.nspname = 'public' and not t.tgisinternal),
  'vistas', (select jsonb_agg(viewname) from pg_views where schemaname = 'public'),
  'extensiones', (select jsonb_agg(extname || ' ' || extversion order by extname) from pg_extension),
  'filas_aproximadas', (select jsonb_object_agg(relname, n_live_tup) from pg_stat_user_tables where schemaname = 'public')
)) as esquema;
