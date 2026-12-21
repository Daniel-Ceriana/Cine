-- =====================================================================
-- Datos de prueba · P1 (recorrida de pantallas)
-- Ejecutar completo en Supabase > SQL Editor. Se puede ejecutar varias veces: primero borra lo que haya
-- cargado antes este mismo script y después lo vuelve a crear (las fechas se recalculan a partir de hoy).
--
-- Qué carga:
--  * 6 películas en cartelera (estrenadas), con 2 funciones futuras cada una -> listado, filtros y "Ver funciones".
--  * Ventas pagadas en los últimos días para 5 de ellas -> "Las más vendidas" (podio de 3).
--      El Último Proyector 14 entradas > Noche de Estreno 9 > La Sala Vacía 6 > Rollo Perdido 3 > Butaca 14: 1
--      (si hay ventas reales de los últimos 30 días, también compiten en el ranking).
--  * 4 películas con estreno futuro y sin funciones -> "Próximamente" (una con nombre largo, para ver cómo se corta).
--  * Reseñas: 15 en "El Último Proyector" (para ver la lista larga y "Ver las N reseñas restantes"),
--    2 en "Noche de Estreno" y 1 en "Pochoclo Galáctico". Las escriben 15 cuentas de prueba
--    (prueba-p1-01@example.com ... -15) que se crean en auth.users y profiles SIN contraseña: no pueden iniciar
--    sesión, solo existen para firmar las reseñas. Van a aparecer en Supabase > Authentication > Users.
--  * Cuentas de ACCESO RÁPIDO (botones del login, solo con ng serve), una por rol, contraseña Prueba1234:
--      rapido-cliente@example.com   cliente: 500 puntos, $5.000 de crédito y una compra pasada de El Último Proyector
--      rapido-entradas@example.com  empleado de entradas
--      rapido-candy@example.com     empleado de candy
--      rapido-admin@example.com     admin
--    Estas SÍ pueden iniciar sesión (tienen contraseña e identidad de email).
--  * Una sala de prueba INACTIVA (número 901) donde van todas las funciones de prueba. Está inactiva para que
--    crear_funciones nunca le asigne funciones reales; las funciones que ya tiene se ven y se pueden comprar igual.
--
-- Cómo se reconocen: ids fijos que empiezan con a1000000-, sala 901 y compras a nombre de "Prueba P1".
-- Las imágenes son aleatorias (picsum.photos).
-- Para sacar todo: p1_borrar_datos_prueba.sql
-- Nota: los triggers del log registran estas altas y bajas en "Log" (sin usuario, porque corre desde el editor).
-- =====================================================================

do $$
declare
  v_tz    constant text := 'America/Argentina/Buenos_Aires';
  v_hoy   date := (now() at time zone v_tz)::date;   -- hoy en hora argentina
  v_sala  constant uuid := 'a1000000-0000-4000-8000-000000000100';
  v_ids   constant uuid[] := array[
    'a1000000-0000-4000-8000-000000000001', 'a1000000-0000-4000-8000-000000000002',
    'a1000000-0000-4000-8000-000000000003', 'a1000000-0000-4000-8000-000000000004',
    'a1000000-0000-4000-8000-000000000005', 'a1000000-0000-4000-8000-000000000006',
    'a1000000-0000-4000-8000-000000000007', 'a1000000-0000-4000-8000-000000000008',
    'a1000000-0000-4000-8000-000000000009', 'a1000000-0000-4000-8000-00000000000a'
  ]::uuid[];
  -- 15 cuentas de prueba: a1000000-0000-4000-8000-000000000201 ... -00000000020f
  v_usuarios uuid[] := array(
    select ('a1000000-0000-4000-8000-' || lpad(to_hex(512 + n), 12, '0'))::uuid from generate_series(1, 15) n
  );
  -- 4 cuentas de acceso rápido: cliente, entradas, candy, admin
  v_rapidos constant uuid[] := array[
    'a1000000-0000-4000-8000-000000000301', 'a1000000-0000-4000-8000-000000000302',
    'a1000000-0000-4000-8000-000000000303', 'a1000000-0000-4000-8000-000000000304'
  ]::uuid[];
  v_funcion uuid;
  v_compra  uuid;
  v_inicio  timestamptz;
  v_precio  constant numeric := 5000;
  r         record;
  i         int;
begin
  -- -------------------------------------------------------------------
  -- 0) Borrar lo cargado antes por este script (compras -> funciones -> películas -> sala)
  -- -------------------------------------------------------------------
  delete from compras
   where funcion_id in (select id from funciones where sala_id = v_sala or pelicula_id = any (v_ids));
  delete from funciones where sala_id = v_sala or pelicula_id = any (v_ids);
  delete from peliculas where id = any (v_ids);   -- pelicula_generos, reseñas y alertas se borran en cascada
  delete from salas where id = v_sala;
  delete from auth.users where id = any (v_usuarios);   -- profiles y reseñas se borran en cascada
  delete from auth.users where id = any (v_rapidos);    -- también identidades, profiles, puntos, crédito, notificaciones
  delete from compras where usuario_id is null and email like 'rapido-%@example.com';  -- compras del cliente rápido en otras salas

  -- -------------------------------------------------------------------
  -- 1) Sala de prueba (inactiva, 2D)
  -- -------------------------------------------------------------------
  insert into salas (id, numero, nombre, formato, activa)
  values (v_sala, 901, 'Sala de prueba P1', '2D', false);

  -- -------------------------------------------------------------------
  -- 2) Películas: 1 a 6 en cartelera, 7 a 10 próximas
  -- -------------------------------------------------------------------
  insert into peliculas (id, nombre, sinopsis, imagen_url, duracion_minutos, restriccion_edad, fecha_estreno, destacada)
  values
    (v_ids[1], 'El Último Proyector', 'Un proyectorista jubilado vuelve al cine de su barrio para una última función.',
       'https://picsum.photos/seed/ph-p1-01/400/600', 118, 0,  v_hoy - 40, true),
    (v_ids[2], 'Noche de Estreno', 'Todo lo que puede salir mal en la noche de estreno de una comedia, sale peor.',
       'https://picsum.photos/seed/ph-p1-02/400/600', 102, 13, v_hoy - 25, false),
    (v_ids[3], 'La Sala Vacía', 'Cada noche, a las 23:59, alguien compra la butaca F13. Nunca nadie la ocupa.',
       'https://picsum.photos/seed/ph-p1-03/400/600', 95,  18, v_hoy - 18, false),
    (v_ids[4], 'Rollo Perdido', 'Dos hermanos recorren la Patagonia buscando el último rollo de una película perdida.',
       'https://picsum.photos/seed/ph-p1-04/400/600', 130, 0,  v_hoy - 12, true),
    (v_ids[5], 'Butaca 14', 'Un thriller que transcurre entero durante una función de cine.',
       'https://picsum.photos/seed/ph-p1-05/400/600', 110, 13, v_hoy - 8,  false),
    (v_ids[6], 'Pochoclo Galáctico', 'Un grano de maíz sueña con explotar en el espacio.',
       'https://picsum.photos/seed/ph-p1-06/400/600', 92,  0,  v_hoy - 3,  false),
    (v_ids[7], 'Cortina Roja', 'Un musical sobre la última compañía de teatro de revista de la calle Corrientes.',
       'https://picsum.photos/seed/ph-p1-07/400/600', 125, 0,  v_hoy + 12, false),
    (v_ids[8], 'Fundido a Negro: La Última Función de la Noche en el Viejo Cine del Puerto',
       'Nombre largo a propósito, para ver cómo se acomoda en las tarjetas.',
       'https://picsum.photos/seed/ph-p1-08/400/600', 140, 13, v_hoy + 20, false),
    (v_ids[9], 'Créditos Finales', 'Dos acomodadores se enamoran entre función y función.',
       'https://picsum.photos/seed/ph-p1-09/400/600', 104, 0,  v_hoy + 30, false),
    (v_ids[10], 'Doble Función', 'Un robo planeado para durar exactamente lo que dura una película.',
       'https://picsum.photos/seed/ph-p1-10/400/600', 115, 13, v_hoy + 45, false);

  -- Géneros (se crean si faltan y se asignan por nombre)
  insert into generos (nombre)
  select g from unnest(array['Drama', 'Comedia', 'Terror', 'Aventura', 'Suspenso', 'Animación',
                             'Ciencia ficción', 'Musical', 'Romance', 'Acción']) as g
  on conflict (nombre) do nothing;

  insert into pelicula_generos (pelicula_id, genero_id)
  select x.pelicula_id, g.id
    from (values
      (v_ids[1], 'Drama'), (v_ids[2], 'Comedia'), (v_ids[3], 'Terror'), (v_ids[3], 'Suspenso'),
      (v_ids[4], 'Aventura'), (v_ids[4], 'Drama'), (v_ids[5], 'Suspenso'), (v_ids[6], 'Animación'),
      (v_ids[6], 'Ciencia ficción'), (v_ids[7], 'Musical'), (v_ids[8], 'Drama'), (v_ids[8], 'Suspenso'),
      (v_ids[9], 'Romance'), (v_ids[10], 'Acción')
    ) as x (pelicula_id, nombre)
    join generos g on g.nombre = x.nombre;

  -- -------------------------------------------------------------------
  -- 3) Funciones futuras: la película N tiene funciones dentro de N días, a las 19:00 (castellano) y a las
  --    22:00 (subtitulada). Las más largas bloquean la sala hasta las 21:45, así que no se pisan.
  -- -------------------------------------------------------------------
  for i in 1..6 loop
    insert into funciones (pelicula_id, sala_id, inicio, idioma, precio_base)
    values
      (v_ids[i], v_sala, ((v_hoy + i) + time '19:00') at time zone v_tz, 'castellano',  v_precio),
      (v_ids[i], v_sala, ((v_hoy + i) + time '22:00') at time zone v_tz, 'subtitulada', v_precio);
  end loop;

  -- -------------------------------------------------------------------
  -- 4) Ventas: funciones pasadas (una por día, a las 15:00) con compras pagadas el día anterior.
  --    Cada compra ocupa butacas seguidas de una fila, empezando por el número 6.
  -- -------------------------------------------------------------------
  for r in
    select * from (values
      (1, 6, 'D', 8), (1, 6, 'E', 6),   -- El Último Proyector: 14
      (2, 5, 'D', 5), (2, 5, 'E', 4),   -- Noche de Estreno: 9
      (3, 4, 'F', 6),                   -- La Sala Vacía: 6
      (4, 3, 'G', 3),                   -- Rollo Perdido: 3
      (5, 2, 'H', 1)                    -- Butaca 14: 1
    ) as v (peli, dias_atras, fila, cantidad)
  loop
    v_inicio := ((v_hoy - r.dias_atras) + time '15:00') at time zone v_tz;

    select id into v_funcion from funciones where sala_id = v_sala and inicio = v_inicio;
    if v_funcion is null then
      insert into funciones (pelicula_id, sala_id, inicio, idioma, precio_base)
      values (v_ids[r.peli], v_sala, v_inicio, 'castellano', v_precio)
      returning id into v_funcion;
    end if;

    insert into compras (funcion_id, email, nombre, estado, expira_at, subtotal, total, precio_entrada,
                         pagada_at, created_at)
    values (v_funcion, 'prueba-p1@example.com', 'Prueba P1', 'pagada', v_inicio - interval '1 day',
            v_precio * r.cantidad, v_precio * r.cantidad, v_precio,
            v_inicio - interval '1 day', v_inicio - interval '1 day')
    returning id into v_compra;

    insert into compra_butacas (compra_id, funcion_id, butaca_codigo, precio, estado)
    select v_compra, v_funcion, r.fila || n, v_precio, 'vendida'
      from generate_series(6, 5 + r.cantidad) as n;
  end loop;

  -- -------------------------------------------------------------------
  -- 5) Cuentas de prueba y reseñas
  --    auth.users: lo mínimo para que exista la cuenta. Los tokens van en '' (no null) porque el panel de Supabase
  --    falla al listar usuarios con esos campos en null. Sin contraseña ni identidad: no se puede iniciar sesión.
  -- -------------------------------------------------------------------
  insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
                          raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
                          confirmation_token, recovery_token, email_change_token_new, email_change)
  select '00000000-0000-0000-0000-000000000000', v_usuarios[n], 'authenticated', 'authenticated',
         'prueba-p1-' || lpad(n::text, 2, '0') || '@example.com', '', now(),
         '{"provider": "email", "providers": ["email"]}', '{}', now(), now(), '', '', '', ''
    from generate_series(1, 15) n;

  insert into profiles (id, email, nombre, apellido, fecha_nacimiento, rol)
  select v_usuarios[n], 'prueba-p1-' || lpad(n::text, 2, '0') || '@example.com', x.nombre, x.apellido,
         date '1990-01-01' + n * 200, 'cliente'
    from (values
      (1, 'Lucía', 'Fernández'), (2, 'Martín', 'Gómez'), (3, 'Sofía', 'López'), (4, 'Joaquín', 'Pérez'),
      (5, 'Valentina', 'Romero'), (6, 'Tomás', 'Sánchez'), (7, 'Camila', 'Díaz'), (8, 'Mateo', 'Álvarez'),
      (9, 'Martina', 'Torres'), (10, 'Benjamín', 'Ruiz'), (11, 'Julieta', 'Ramírez'), (12, 'Facundo', 'Flores'),
      (13, 'Agustina', 'Acosta'), (14, 'Nicolás', 'Benítez'), (15, 'Florencia', 'Medina')
    ) as x (n, nombre, apellido);

  -- "El Último Proyector": 15 reseñas, de distinto largo (dos sin comentario y una de casi 300 caracteres, el máximo)
  insert into resenias (pelicula_id, usuario_id, estrellas, comentario, created_at, updated_at)
  select v_ids[1], v_usuarios[x.n], x.estrellas, x.comentario,
         now() - make_interval(days => x.n, hours => x.n * 3), now() - make_interval(days => x.n, hours => x.n * 3)
    from (values
      (1, 5, 'Me hizo llorar. La escena final en la cabina de proyección es hermosa.'),
      (2, 4, 'Muy linda, aunque se hace un poco larga en la mitad.'),
      (3, 5, null),
      (4, 3, 'Correcta. Esperaba más del guion.'),
      (5, 5, 'Una carta de amor al cine de barrio. La fotografía es impecable y la música acompaña muy bien. '
             || 'Fui con mi abuelo, que trabajó de acomodador, y salió emocionado. Ojalá hubiera más películas así, '
             || 'que se toman su tiempo y confían en el espectador. La recomiendo a los que extrañan las salas de antes.'),
      (6, 4, 'Buena. El protagonista está enorme.'),
      (7, 2, 'No es para mí, demasiado lenta.'),
      (8, 5, '¡Excelente!'),
      (9, 4, 'Linda historia, bien contada.'),
      (10, 5, 'De lo mejor que vi este año.'),
      (11, 3, 'Está bien, pero el final es predecible.'),
      (12, 4, null),
      (13, 5, 'Hermosa. Vayan a verla al cine, no esperen a que salga en streaming.'),
      (14, 1, 'Me dormí.'),
      (15, 4, 'Muy recomendable para ver en familia.')
    ) as x (n, estrellas, comentario);

  -- "Noche de Estreno": 2 reseñas · "Pochoclo Galáctico": 1 reseña
  insert into resenias (pelicula_id, usuario_id, estrellas, comentario, created_at, updated_at)
  values
    (v_ids[2], v_usuarios[1], 4, 'Me reí mucho, sobre todo con el acomodador.', now() - interval '2 days', now() - interval '2 days'),
    (v_ids[2], v_usuarios[2], 3, 'Graciosa pero despareja.',                    now() - interval '1 day',  now() - interval '1 day'),
    (v_ids[6], v_usuarios[3], 5, 'A los chicos les encantó.',                    now() - interval '5 hours', now() - interval '5 hours');

  -- -------------------------------------------------------------------
  -- 6) Cuentas de acceso rápido (una por rol), contraseña Prueba1234
  --    Para poder iniciar sesión hacen falta dos cosas: la contraseña cifrada en auth.users (crypt con bcrypt, de la
  --    extensión pgcrypto que Supabase trae en el esquema "extensions") y una fila en auth.identities que diga que la
  --    cuenta entra con email.
  -- -------------------------------------------------------------------
  for r in
    select * from (values
      (1, 'rapido-cliente@example.com',  'Cliente',  'Rápido', 'cliente'),
      (2, 'rapido-entradas@example.com', 'Empleado', 'Entradas', 'empleado_entradas'),
      (3, 'rapido-candy@example.com',    'Empleado', 'Candy', 'empleado_candy'),
      (4, 'rapido-admin@example.com',    'Admin',    'Rápido', 'admin')
    ) as v (n, email, nombre, apellido, rol)
  loop
    insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
                            raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
                            confirmation_token, recovery_token, email_change_token_new, email_change)
    values ('00000000-0000-0000-0000-000000000000', v_rapidos[r.n], 'authenticated', 'authenticated', r.email,
            extensions.crypt('Prueba1234', extensions.gen_salt('bf')), now(),
            '{"provider": "email", "providers": ["email"]}', '{}', now(), now(), '', '', '', '');

    insert into auth.identities (id, user_id, provider_id, provider, identity_data, last_sign_in_at, created_at, updated_at)
    values (gen_random_uuid(), v_rapidos[r.n], v_rapidos[r.n]::text, 'email',
            jsonb_build_object('sub', v_rapidos[r.n]::text, 'email', r.email, 'email_verified', true),
            now(), now(), now());

    insert into profiles (id, email, nombre, apellido, fecha_nacimiento, rol)
    -- rol es de tipo enum (user_role): el texto que viene de la lista hay que convertirlo con ::user_role
    values (v_rapidos[r.n], r.email, r.nombre, r.apellido, date '1995-05-20', r.rol::user_role);
  end loop;

  -- Cliente rápido: saldo de puntos y crédito, con su movimiento en el historial (así cierran los totales)
  update profiles set puntos = 500, credito = 5000 where id = v_rapidos[1];
  insert into puntos_movimientos (usuario_id, tipo, puntos, descripcion)
  values (v_rapidos[1], 'ganado', 500, 'Puntos de regalo (datos de prueba)');
  insert into credito_movimientos (usuario_id, monto, descripcion)
  values (v_rapidos[1], 5000, 'Crédito de regalo (datos de prueba)');

  -- Cliente rápido: una compra pagada de una función que ya pasó (El Último Proyector, hace 6 días) -> "Mis películas"
  -- y la posibilidad de reseñarla
  v_inicio := ((v_hoy - 6) + time '15:00') at time zone v_tz;
  select id into v_funcion from funciones where sala_id = v_sala and inicio = v_inicio;

  insert into compras (funcion_id, usuario_id, email, nombre, estado, expira_at, subtotal, total, precio_entrada,
                       pagada_at, created_at)
  values (v_funcion, v_rapidos[1], 'rapido-cliente@example.com', 'Cliente Rápido', 'pagada', v_inicio - interval '2 days',
          v_precio * 2, v_precio * 2, v_precio, v_inicio - interval '2 days', v_inicio - interval '2 days')
  returning id into v_compra;

  insert into compra_butacas (compra_id, funcion_id, butaca_codigo, precio, estado)
  values (v_compra, v_funcion, 'C6', v_precio, 'vendida'),
         (v_compra, v_funcion, 'C7', v_precio, 'vendida');
end $$;

-- Verificación: tiene que mostrar las 5 películas de prueba con ventas, de mayor a menor
select p.nombre, m.entradas
  from peliculas_mas_vendidas(30, 10) m
  join peliculas p on p.id = m.pelicula_id;
