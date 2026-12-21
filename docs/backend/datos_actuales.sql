-- =====================================================================
-- P4 · Datos actuales del catálogo, para elegir qué pasa a los datos base de la demo (solo lectura)
-- Ejecutar en Supabase > SQL Editor. Devuelve UNA celda: copiarla y guardarla en docs/backend/datos_actuales.json
-- Trae películas, géneros, salas, candy, combos, cupones, canje de puntos y configuración.
-- NO trae cuentas, compras ni reseñas (datos de personas): esos no se migran.
-- "de_prueba" = cargado por los scripts de datos de prueba (ids que empiezan con a1000000-).
-- =====================================================================
select jsonb_pretty(jsonb_build_object(
  'peliculas', (
    select jsonb_agg(jsonb_build_object(
             'id', p.id, 'nombre', p.nombre, 'sinopsis', p.sinopsis, 'imagen_url', p.imagen_url,
             'duracion_minutos', p.duracion_minutos, 'restriccion_edad', p.restriccion_edad,
             'fecha_estreno', p.fecha_estreno, 'activa', p.activa, 'destacada', p.destacada,
             'precio_preventa', p.precio_preventa, 'dias_preventa', p.dias_preventa, 'cargada_el', p.created_at::date,
             'de_prueba', p.id::text like 'a1000000-%',
             'generos', (select coalesce(jsonb_agg(g.nombre order by g.nombre), '[]') from pelicula_generos pg
                           join generos g on g.id = pg.genero_id where pg.pelicula_id = p.id),
             'funciones', (select count(*) from funciones f where f.pelicula_id = p.id),
             'entradas_vendidas', (select count(*) from compra_butacas cb join funciones f on f.id = cb.funcion_id
                                    where f.pelicula_id = p.id and cb.estado = 'vendida'))
           order by p.created_at)
      from peliculas p),
  'generos', (select jsonb_agg(nombre order by nombre) from generos),
  'salas', (select jsonb_agg(jsonb_build_object('numero', numero, 'nombre', nombre, 'formato', formato, 'activa', activa)
                             order by numero) from salas),
  'categorias_producto', (select jsonb_agg(jsonb_build_object('nombre', nombre, 'orden', orden, 'activa', activa)
                                           order by orden) from categorias_producto),
  'productos', (
    select jsonb_agg(jsonb_build_object(
             'id', pr.id, 'nombre', pr.nombre, 'categoria', c.nombre, 'descripcion', pr.descripcion, 'precio', pr.precio,
             'costo_puntos', pr.costo_puntos, 'imagen_url', pr.imagen_url, 'orden', pr.orden, 'activo', pr.activo,
             'cargado_el', pr.created_at::date)
           order by c.orden, pr.orden)
      from productos pr join categorias_producto c on c.id = pr.categoria_id),
  'combos', (
    select jsonb_agg(jsonb_build_object(
             'nombre', co.nombre, 'descripcion', co.descripcion, 'precio', co.precio,
             'cantidad_entradas', co.cantidad_entradas, 'imagen_url', co.imagen_url, 'activo', co.activo,
             'destacado', co.destacado,
             'productos', (select coalesce(jsonb_agg(ci.cantidad || ' × ' || pr.nombre), '[]') from combo_items ci
                             join productos pr on pr.id = ci.producto_id where ci.combo_id = co.id))
           order by co.orden)
      from combos co),
  'cupones', (select jsonb_agg(jsonb_build_object('nombre', nombre, 'tipo', tipo, 'porcentaje', porcentaje,
                                                  'edad_min', edad_min, 'edad_max', edad_max, 'activo', activo))
                from cupones),
  'recompensas', (select jsonb_agg(jsonb_build_object('nombre', nombre, 'tipo', tipo, 'costo_puntos', costo_puntos,
                                                      'activa', activa)) from recompensas),
  'configuracion', (select jsonb_object_agg(clave, valor) from configuracion)
)) as datos;
