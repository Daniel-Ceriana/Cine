# P4 · Plan del backend en NestJS

Plan de la sesión P4 (**terminado el 2026-12-21**): inventario, decisiones con sus alternativas y división de P5.

## 1. Cómo funciona hoy

```mermaid
flowchart LR
  A["Angular (Firebase Hosting)"]
  subgraph Supabase
    AU["Auth: registro, login, sesión"]
    API["API automática sobre las tablas"]
    RPC["30 funciones SQL que llama la app"]
    RT["Realtime: aviso 'cambió una butaca'"]
    ST["Storage: bucket imagenes"]
    DB[("Postgres: 24 tablas, RLS, triggers")]
  end
  A --> AU --> DB
  A -->|leer y editar catálogo| API --> DB
  A -->|reglas de negocio| RPC --> DB
  DB -->|trigger| RT --> A
  A -->|subir y ver imágenes| ST
```

Angular habla directo con la base. Lo que impide que alguien haga lo que no debe son las políticas RLS y los controles
adentro de las funciones SQL: por eso hay ~6.500 líneas de SQL. En NestJS ese lugar lo ocupan los guards y los servicios.

## 2. Inventario

**A favor para migrar:** los componentes no conocen a Supabase. Solo lo usan 21 archivos de `services/` y
`utilidades/subir-imagen.ts`: se cambian esos y las pantallas quedan casi iguales.

| Módulo de Nest (borrador) | Tablas | Qué usa hoy la app | Dificultad |
|---|---|---|---|
| `auth` y `usuarios` | `auth.users`, `profiles` | registro, login, sesión, perfil, personal y cambio de rol | Alta |
| `peliculas` | `peliculas`, `generos`, `pelicula_generos` | alta y edición, `peliculas_mas_vendidas`, `resumen_postergar_estreno` | Media |
| `salas` | `salas`, `butacas` | alta y edición | Baja |
| `funciones` | `funciones` | `crear_funciones_horarios`, `modificar_funciones`, `cancelar_funcion`, `resumen_cancelacion` | Alta |
| `compras` | `compras`, `compra_butacas`, `compra_items`, `compra_combos` | `reservar_butacas`, `definir_candy_compra`, `confirmar_pago`, `liberar_compra`, `cancelar_compra`, `buscar_entrada`, `butacas_ocupadas`, tiempo real | **La más alta** |
| `candy` | `productos`, `categorias_producto`, `combos`, `combo_items` | alta y edición, `guardar_combo` | Media |
| `beneficios` | `cupones`, `recompensas`, `puntos_movimientos`, `credito_movimientos` | `mi_cupon`, movimientos, alta y edición; 2x1 (nuevo) | Media |
| `resenias` | `resenias`, vista `peliculas_puntuacion` | `resenias_de_pelicula`, `guardar_resenia`, `eliminar_resenia`, `puede_resenar`, `mis_peliculas` | Baja |
| `avisos` | `notificaciones`, `alertas_estreno` | `activar_alerta`, `quitar_alerta`, `revisar_alertas`, notificaciones | Baja |
| `validacion` | `compras` | `evaluar_codigo`, `validar_codigo` | Media |
| `reportes` | (lee ventas) | `reporte_facturacion`, `ranking_*` (3), `ocupacion_horarios` | Media |
| `log` | `log_actividad`, vista `log_usuarios` | lectura; hoy lo escriben 12 triggers | Media |
| `configuracion` | `configuracion` | lectura y edición | Baja |
| `archivos` | bucket `imagenes` | subir imagen y obtener su dirección | Baja |

**Lo que la base garantiza hoy y no se puede perder**
- Una butaca no se vende dos veces: índice único parcial en `compra_butacas` (reservada o vendida).
- Dos funciones no se pisan en una sala: restricción de exclusión sobre `funciones`.
- La reserva vence sola a los minutos configurados.
- Cada compra es todo o nada (transacción): butacas, candy, cupón, puntos y crédito.
- Lo que hace el personal queda en el log aunque se saltee la pantalla.

**Base real comparada con los scripts (2026-12-21).** Se ejecutaron los 22 scripts en una base temporal y se comparó el
resultado con `docs/backend/esquema_real.json`:
- Funciones, triggers y vistas: los mismos en las dos (se compararon los nombres y los parámetros, no el código interno).
- Sobran 5 tablas de versiones viejas que la app no usa: `canjes`, `resenas`, `productos_vieja`, `compra_productos` y
  `categorias_producto_vieja`; y 3 enums sin uso: `formato`, `tipo_butaca`, `estado_compra`. No se migran.
- `profiles.rol` es el enum `user_role` (en los scripts, texto con control).
- `peliculas` es más permisiva en la base: `imagen_url`, `restriccion_edad` y `destacada` aceptan vacío, falta el control de
  duración mayor a 0 y la restricción acepta cualquier edad de 0 a 18. El modelo nuevo toma la versión estricta: antes de
  migrar datos hay que revisar que las películas la cumplan.
- `pg_cron` no está instalado: hoy ninguna tarea programada libera las reservas vencidas. En Nest se hace con
  `@nestjs/schedule` (bloque 3).
- No se migran `tipo_sangre`, `color_ojos` ni `dias_vacaciones`.

## 3. Dónde vive el proyecto

**Propuesta: la misma carpeta y el mismo repositorio**, con cada parte en su subcarpeta.

```
tp1/                 <- misma carpeta, mismo repo "Cine", mismo chat
├─ web/              <- lo que hoy está en la raíz: src, public, angular.json, package.json, firebase.json...
├─ api/              <- NestJS
├─ docs/  docs-tp/  Diagramas/
├─ supabase/         <- queda como referencia hasta terminar la migración
└─ README.md  .gitignore
```

Mover Angular a `web/` es el **primer paso de P5a**, en un commit propio y sin otros cambios. Hay que ajustar `.gitignore`
(`/dist`, `/node_modules`), `scripts/`, `.vscode/` y las rutas de `docs/maquetas`. `git mv` conserva la historia.

**Si algún día se mueve la carpeta** (por ejemplo a `C:\Proyectos\picture-house`):
1. Commitear, cerrar VS Code y mover la carpeta entera (`api/.env` no está en git: tiene que ir en la mudanza).
2. Claude Code guarda chats y memoria en `~/.claude/projects/<ruta de la carpeta con guiones>`: con otra ruta, arranca vacío.
   Copiar (no mover) ahí el contenido de la carpeta vieja, sobre todo `memory/`. Es un paso manual, no documentado
   oficialmente; lo documentado es `claude --resume <id>`, que encuentra un chat desde cualquier carpeta.
3. Lo importante del proyecto está en `docs/`, no en el chat: con la hoja de ruta y este plan se puede seguir en uno nuevo.

## 4. Decisiones

| Bloque | Tema | Estado |
|---|---|---|
| 1 | Carpeta, alcance, base y acceso a datos, dónde van las reglas, imágenes | ✔ Decidido |
| 2 | Autenticación y roles, qué reemplaza a la RLS | ✔ Decidido, programado en P5b (el acceso a datos ajenos se controla con una prueba: ver P5f) |
| 2b | Demo pública y reinicio de los datos (P6 y P7, pero cambia el diseño desde el principio) | ✔ Decidido (falta el criterio exacto del reinicio) |
| 3 | Compra: reserva, doble venta, vencimiento, tiempo real | ✔ Decidido |
| 4 | API: REST o GraphQL, validación, documentación, errores; archivos | ✔ Decidido |
| 5 | Despliegue, migración de datos y convivencia con Supabase | ✔ Decidido |
| 6 | División de P5 en sub-sesiones | ✔ Decidido |

### Bloque 1 (2026-12-21)
- **Alcance:** se reemplaza todo Supabase (login, API, tiempo real e imágenes).
- **Base:** Postgres, en Docker para desarrollar. Descartadas MySQL y MongoDB: habría que rehacer las tablas y se perdería la
  restricción de exclusión de `funciones`.
- **Acceso a datos:** TypeORM (decoradores, bloqueos, índices parciales y exclusión). Descartadas Prisma y Drizzle.
- **Reglas de negocio:** en servicios de Nest; la base conserva las restricciones como última garantía.
- **Carpeta:** `web/` + `api/` en la misma carpeta y repositorio.
- **Imágenes: Cloudinary.** Plan gratis: 25 créditos por mes (1 crédito = 1 GB guardado, 1 GB entregado o 1.000
  transformaciones), sin tarjeta, sin vencimiento, hasta 10 MB por imagen y un solo entorno. Al pasarse avisa y puede terminar
  deshabilitando la cuenta; no se describe ningún cobro automático en el plan gratis. Alternativa: Cloudflare R2 (10 GB gratis),
  pero su dirección pública gratuita es solo para desarrollo y en producción pide un dominio propio.
  Fuentes: cloudinary.com/documentation/billing_and_plans, cloudinary.com/pricing, developers.cloudflare.com/r2.
  En el código va detrás de un `ArchivosService`, para poder cambiar de proveedor tocando un solo archivo.

### Bloque 2 (2026-12-21, en curso)
- **Sesión:** token corto en memoria + token largo en cookie `httpOnly`. Pide que la web y la API compartan dominio (bloque 5).
- **Datos iniciales:** no se migran las cuentas. Se rehacen solo las de acceso rápido (cliente, empleado de entradas, empleado
  de candy y admin), que tienen que existir siempre para poder recorrer toda la app. Las películas y productos cargados por el
  usuario se filtran y pasan a ser parte de los datos base.
- **Recuperar contraseña y confirmar email:** fuera de alcance. Queda en "Ideas para después" de la hoja de ruta.
- **Tokens:** `@nestjs/jwt`. **Contraseñas:** librería `argon2` (Argon2id). Descartados: el Argon2 de Node 24 (experimental) y bcrypt.
- **Permisos:** solo guards de Nest (sesión y rol) y filtros por usuario en los servicios. Descartado: guards + RLS (habría que
  pasar la misma conexión con el usuario a cada servicio y escribir las políticas a mano). Falta definir cómo se evita olvidar
  un filtro (ver bloque 2c).

### Bloque 2b · Demo pública (2026-12-21)
- **Una sola demo compartida**, con un cartel que avisa cuándo vuelve a la versión base.
- **Datos base en archivos del proyecto** (películas y productos del usuario filtrados + datos de prueba), con fechas relativas
  a hoy. El reinicio borra y vuelve a cargar todo en una sola transacción. Botón "Reiniciar ahora" para el propietario.
- **Se reinicia solo si alguien cambió algo** (pedido del usuario). Criterio a confirmar.
- **Imágenes:** carpeta `base/` intocable y `demo/` para lo que suben los visitantes, que el reinicio borra. Solo imágenes,
  máximo 2 MB, achicadas al subir y con límite de subidas por persona.
- **Cuentas de acceso rápido protegidas:** nadie les cambia contraseña ni rol ni las borra.
- **Cuenta de propietario** fuera del reinicio.

### Decisiones sueltas (2026-12-21)
- Registro en la demo: el formulario avisa que es una demo pública y que no se use una contraseña real.
- Límite de pedidos por persona, holgado para poder probar todo; límite de largo en todos los textos.
- Paso a NestJS **de una vez**: toda la API en una rama, Angular se cambia servicio por servicio y se publica junto.
- El proyecto de Supabase se da de baja **después de publicar y comprobar que todo anda**, con una copia de la base.
- Tipos compartidos: propuesta `compartido/` con npm workspaces (a confirmar).
- **API en Render (plan gratis), sin mantenerla despierta:** si tarda en responder, Angular muestra un aviso ("Despertando el
  servidor, puede tardar hasta 1 minuto") en vez de quedar en blanco. Base en Neon. Web en Vercel. Imágenes en Cloudinary.
- **Cookie de sesión:** Vercel reenvía `/api` a Render, así web y API comparten dominio. El tiempo real va directo a Render
  con el token.
- **Textos inapropiados:** reinicio + lista de palabras prohibidas en todos los textos (también los que edita el admin de la
  demo). Moderación con IA de los textos: OpenAI Moderation (`omni-moderation-latest`), [gratis según su página de precios](https://developers.openai.com/api/docs/pricing). Si falla o tarda más de 2 s, se guarda igual y se registra. Sin tarjeta cargada en la cuenta de OpenAI, para que nunca haya cobros. Descartadas:
  Perspective API (Google la cierra el 31/12/2026) y la moderación de Cloudinary (beta; la automática al subir es de pago).

### Imágenes subidas por visitantes: riesgo de contenido ilegal (2026-12-21, decidido)
- Riesgo: que alguien suba material ilegal (por ejemplo, abuso sexual infantil). OpenAI pide no enviar ese material a su API de
  moderación, Cloudinary no permite contenido para adultos, y alojarlo, aunque sea sin saberlo, obliga a borrarlo y denunciarlo.
- **En la demo pública no se suben archivos.** El selector de imagen ofrece una galería de imágenes aprobadas (las de
  `base/`) y avisa que subir está desactivado en la demo. Subir queda solo para la cuenta del propietario.
- La moderación con IA (OpenAI) queda para los **textos**.
- Si igual apareciera algo: no descargarlo ni compartirlo, borrarlo y denunciarlo (UFECI o portal IWF Argentina; y a Cloudinary).

### Prueba de la moderación con IA (2026-12-21)
- La clave funciona (en `api/.env`, ignorado por git). Respuesta en ~1 s por pedido, con varias frases juntas.
- Resultado con 5 frases: detectó bien el insulto, la amenaza y el odio, pero **también marcó una crítica dura y válida**
  ("Malísima, un bodrio, no la vean": acoso 0,40). Por eso no se usa el `flagged` de OpenAI tal cual: se usan **umbrales
  propios por categoría** (propuesta: acoso desde 0,6; el resto, lo que marque OpenAI). OpenAI avisa que los puntajes pueden
  cambiar con nuevas versiones del modelo: hay que volver a calibrar con frases de prueba (quedan en las pruebas de P5).

### Bloque 3 · Compra (2026-12-21)

```mermaid
sequenceDiagram
  participant W as Angular
  participant A as API (Nest)
  participant B as Postgres
  W->>A: POST /reservas (función, butacas)
  A->>B: transacción: libera vencidas de esas butacas + inserta
  B-->>A: ok, o "butaca tomada" (índice único)
  A-->>W: reserva (id secreto, vence en 5 min, desglose de precios)
  A--)W: evento a los que miran esa función: "cambiaron A10, A11"
  W->>A: PUT /reservas/:id (candy, puntos, crédito)
  A-->>W: desglose recalculado por el servidor
  W->>A: POST /reservas/:id/pago
  A->>B: transacción: bloquea la compra, controla que no venció, cobra, suma puntos
  A-->>W: entrada con código y QR
```

- **Doble venta:** índice único parcial (una butaca reservada o vendida por función) + transacción. Si dos piden la misma a la
  vez, la base rechaza a la segunda y se responde "La butaca A10 ya no está disponible".
- **Vencimiento "perezoso":** cada reserva tiene `compras.expira_at`. Se considera libre la que venció, y se borra en la misma
  transacción cuando alguien la pide. Funciona aunque el servidor se haya dormido (Render).
- **Precios en el servidor:** Angular manda lo elegido y muestra el desglose que devuelve la API (2x1, cupón, puntos,
  crédito). Las reglas de P2 se programan una sola vez, en Nest.
- **Recargar la página:** el id de la reserva (secreto, imposible de adivinar) queda en la pestaña; al volver, se pide su estado.
- **Iniciar sesión a mitad de la compra:** la reserva pasa a la cuenta.
- **Pagar dos veces (doble clic):** el segundo pedido encuentra la compra ya pagada y devuelve la misma entrada.
- **Mapa en vivo: SSE** (Server-Sent Events), sin consultas periódicas de respaldo (decisión del usuario). No hace falta
  instalar nada: el navegador trae `EventSource` y Nest, `@Sse()`.
- Decidido: vencimiento perezoso, precios solo en el servidor y SSE. **Doble venta: índice único + transacción.** Redis
  queda afuera (evaluado para caché y límite de pedidos; el usuario lo deja para otro proyecto).

### Bloque 4 · API (2026-12-21)
- **REST**, con rutas en castellano (`/api/peliculas`, `/api/reservas`). Descartado GraphQL.
- **Validación con `class-validator` y `class-transformer`.** Ojo con los precios (pedido del usuario): lo que carga el admin
  (precio de una película, un producto, un combo) es mayor a 0; pero el total de una compra puede ser 0 (2x1, puntos, crédito o
  cupón). Total 0 = se confirma sin pago ("Confirmar" en vez de "Pagar", como en el prototipo). Una entrada pagada con puntos
  vale 0 en dinero, salvo el recargo VIP. Ningún importe puede ser negativo.
- **Swagger** en `/api/docs`.
- **Errores** siempre como `{ mensaje, campo? }`, en castellano; un filtro de excepciones traduce también los de la base.
- **Servicios de Angular escritos a mano** con `HttpClient` + un interceptor que agrega y renueva el token.
- **Configuración** con `@nestjs/config`: si falta una variable, la API no arranca y dice cuál.
- Librerías aprobadas: `class-validator`, `class-transformer`, `@nestjs/swagger`, `@nestjs/config`, `cloudinary`.

### Bloque 5 · Despliegue y datos (2026-12-21)
- Servicios: Neon (Postgres), Render (API), Vercel (web, reenvía `/api` a Render), Cloudinary (imágenes), OpenAI (moderación).
- **Migraciones de TypeORM**, numeradas y aplicadas solas al publicar. `synchronize` solo en pruebas.
- **Dos entornos:** local (Postgres en Docker con `docker compose up`) y producción. Sin entorno intermedio.
- **Publicación automática** al pasar cambios a `main` (Render y Vercel). Firebase y Supabase se dan de baja al final.
- **Datos base:** `docs/backend/seleccion_datos_base.md` (aprobada). Las imágenes se copian a la carpeta `base/` de Cloudinary.

### P5a · Decisiones de implementación (2026-12-22)
- **Herramientas de Nest 12:** el proyecto nuevo trae **Vitest** (el mismo de `web/`, sin SWC) y **oxlint** en vez de Jest
  y ESLint; se usan los dos. Si la regla propia de "datos con dueño" (P5f) se complica en oxlint, se evalúa ahí.
  Módulos ES (`"type": "module"`), como genera Nest 12.
- **`compartido/`:** solo tipos, importados con `import type` (no se compila ni se ejecuta). Por ahora `RespuestaError`,
  `Rol`, `AccionLog` y `EntidadLog`.
- **Migraciones:** escritas a mano en SQL; las entidades llegan con cada módulo. La API aplica las pendientes al arrancar
  (`migrationsRun`), así se publican solas. `synchronize` siempre apagado.
- **Cambios al esquema respecto de Supabase** (migración `Inicial`):
  - `usuarios` (email + `password_hash` + datos del perfil) reemplaza a `auth.users` + `profiles`; email único sobre
    `lower(email)`. Rol como texto con check.
  - Importes `numeric(12,2)`, porcentajes `numeric(5,2)`; checks de "nunca negativo" en saldos e importes de compras;
    movimientos de puntos y crédito distintos de 0. TypeORM devuelve `numeric` como texto: transformador `numerico`.
  - Textos con largo máximo (`varchar(n)`).
  - Un solo vencimiento por reserva: `compras.expira_at` (sale `compra_butacas.reservada_hasta`, que lo repetía).
  - `peliculas` estricta (los 27 registros actuales la cumplen). Nuevo check `fin_bloqueo > inicio` en `funciones`.
  - Sin funciones SQL, triggers, vistas ni `log_actividad.lote`. `compras.codigo` y `funciones.fin_bloqueo` los
    calculan los servicios. `generos.id` como identity.
  - La configuración (5 valores) se carga en la misma migración. Las butacas siguen sin sala (todas las salas iguales).
  - Los checks de `log_actividad.accion/entidad` se mantienen: un valor nuevo va en `compartido/` y en una migración.
- **Errores:** nuestro código lanza siempre con objeto (`new NotFoundException({ mensaje: '...' })`); los DTO llevan
  sus mensajes en castellano. El filtro traduce los errores de Nest por estado y los de Postgres por código, con
  mensajes propios por restricción en `MENSAJES_RESTRICCIONES`.
- **Log:** `LogService.registrar(datos, manager?)`; el `manager` deja el renglón en la misma transacción que el cambio.
  Lo que hacen los clientes no se registra, salvo un cambio de rol (misma regla que el script 018).
- **Cosas que hacía Supabase y quedan pendientes:** límite de intentos en login y registro con `@nestjs/throttler`,
  contraseña de 8 a 128 caracteres y email normalizado (P5b); fechas en hora argentina con una utilidad propia, porque
  Neon y Render corren en UTC (P5c); en Render se usa la conexión **directa** de Neon, no la del pool (`-pooler`): Neon la recomienda para migraciones y con una sola instancia el pool no hace falta (P5a); Node fijado en 24 con `.node-version` (sin tope, Render instala el último); en TypeORM siempre
  parámetros, nunca SQL armado pegando texto; encabezados de seguridad (`helmet`, a decidir en P5h); copia de seguridad
  y ventana de recuperación de Neon (verificar en P5h).

**Publicación de P5a (2026-12-22):** API en Render, servicio `cine-qm2s` (https://cine-qm2s.onrender.com/api/docs),
plan gratis, rama `nest`, build `npm ci && npm run build -w api`, arranque `npm run start:prod -w api`, health check
`/api/salud`. Base en Neon (proyecto `snowy-cake-18956950`), conexión directa en la variable `DATABASE_URL` de Render.

### P5b · Decisiones de implementación (2026-12-23)
- **Convivencia, sin puente:** en la rama `nest` la sesión es la de Nest y para Supabase todos son visitantes. Hasta que se
  migre cada parte no andan: el resto del admin, la validación, Mis compras, puntos, reseñas, alertas y la compra con sesión
  iniciada (sin sesión sí). El perfil lo avisa (`enMigracion` en `perfil.ts`: sacarlo a medida que se migra). **No hacer
  `firebase deploy` desde `nest`.**
- **Token corto:** JWT de 10 minutos, solo en memoria. Dice quién sos y qué sesión usás; el nombre y el rol se leen de la base
  en cada pedido, así un cambio de rol o un logout valen al instante.
- **Token largo:** `<id de sesión>.<secreto>` en cookie `httpOnly`, `SameSite=Strict`, `Path=/api/auth`, `Secure` en
  producción. 7 días desde el último uso. En la base solo queda el hash SHA-256 (tabla `sesiones`).
- **Rotación:** se cambia en cada renovación, con la fila bloqueada. El recién reemplazado se tolera 30 s (dos pestañas); usar
  uno más viejo cierra la sesión. Costo aceptado: si la respuesta se pierde en la red, hay que volver a ingresar.
- **Rutas cerradas por defecto:** `SesionGuard` y `RolesGuard` son globales; `@Publico()` abre, `@Roles()` restringe,
  `@UsuarioActual()` entrega la cuenta. Sin Passport (sirve para combinar varias formas de login; acá hay una).
- **JSON en `snake_case`**, como los modelos de Angular. En Nest las entidades van en `camelCase` y cada servicio arma el JSON.
- **`usuarios.tipo`:** `normal`, `demo` (una por rol, sin cambio de rol) o `propietario` (uno, con rol admin). El propietario no
  aparece en la lista ni en la búsqueda del personal para los demás admin.
- **Acceso rápido sin contraseña:** `POST /api/auth/acceso-rapido { rol }`, solo si `ACCESO_RAPIDO=si`. En Render, `no` hasta P5g.
- **Propietario:** se crea y se sincroniza al arrancar con `PROPIETARIO_EMAIL` y `PROPIETARIO_PASSWORD`.
- **Registro:** deja la sesión iniciada. **Perfil:** solo lectura.
- **Límites por IP** (en memoria): login 10 por minuto, registro 5 cada 10 minutos, las demás rutas de `auth` 30 por minuto. En
  producción la IP sale de `CF-Connecting-IP`. Comprobado en Render (2026-12-23): el intento 11 da 429, otra persona desde otra red no queda bloqueada, cambiar `X-Forwarded-For` no lo esquiva y Cloudflare rechaza un `CF-Connecting-IP` falso. **En P5h
  revisarlo: con Vercel adelante, esa IP va a ser la de Vercel.**
- **Pruebas e2e:** usan la base `cine_pruebas` y se niegan a correr si `DATABASE_URL` no es local.
- **Pendiente para P5g:** el cliente demo arranca con 0 puntos y 0 de crédito; mostrar los botones en producción; aviso en el
  registro. **Para P5h:** que el service worker no intercepte `/api/docs`.

### P5c · Decisiones de implementación (2026-12-26)
- **Rutas:** las públicas muestran solo lo activo y por venir; las de `/api/admin/...` muestran todo y piden rol admin.
- **Películas:** no se borran, se desactivan: salen de la cartelera y la ficha pública da 404, pero sus funciones y las entradas
  vendidas siguen valiendo (la web lo avisa antes). Los géneros viajan en el mismo pedido que la película.
- **Salas:** se borran solo si nunca tuvieron funciones. Con funciones por venir no cambian de formato.
- **Funciones:** la sala la asigna la API entre las libres del formato; todo o nada. Con ventas **o una reserva vigente** solo
  cambian el precio y la preventa. Las que ya empezaron no se modifican. Fechas y horas se piden y se validan en hora argentina.
- **Superposición:** se bloquean las filas de las salas del formato mientras se elige; además la base tiene una restricción de
  exclusión, por si algo se saltea el servicio.
- **Orden de bloqueo:** película → salas → funciones → compras → usuarios. Respetarlo evita que dos pedidos se traben entre sí.
- **Cancelar:** en una sola transacción cancela la función y sus compras, libera las butacas, acredita el total como crédito,
  devuelve los puntos canjeados, avisa y deja el renglón en el log. Las compras sin cuenta se devuelven en la respuesta para contactarlas.
- **Imágenes:** galería en la tabla `imagenes`; la API rechaza una dirección que no esté ahí (salvo la que la película ya tenía).
  Subir, solo el propietario (`PropietarioGuard`): JPG, PNG o WebP de hasta 2 MB, mirando los primeros bytes y no el nombre.
- **Configuración:** todos los valores en un pedido, todo o nada.
- **Datos de prueba:** `npm run datos -w api` vacía y vuelve a cargar el catálogo de la base local; se niega si no es local.
- **Convivencia:** la compra quedó con un aviso hasta P5e, que la rehízo. La pantalla de Log sigue leyendo Supabase: los renglones nuevos se ven ahí en P5f.
- **Para P5e:** al reservar, bloquear la función con `FOR SHARE`: así no se puede cancelar ni mover mientras alguien reserva.
- **Para P5g:** cargar géneros, butacas y datos base en Neon, y copiar las imágenes de Supabase a Cloudinary.

### P5d · Decisiones de implementación (2026-12-26)
- **Rutas públicas:** `/api/candy` (productos por categoría), `/api/combos`, `/api/recompensas` y `/api/promociones-2x1`. Con sesión:
  `/api/usuarios/yo/cupon`, `/yo/puntos` y `/yo/credito`, siempre de la cuenta del token. Los cambios, en `/api/admin/...`.
- **2x1:** cuenta el **día de la función** en hora argentina, no el de la compra. Son 7 días fijos que se prenden y se apagan. De cada
  2 butacas, una entrada gratis; el recargo VIP se paga siempre. Vale sin cuenta, en preventa y en todos los formatos.
- **2x1 y cupón no se suman:** se aplica el que deja el total más bajo; si empatan, el 2x1.
- **Combos:** solo comida (la migración saca `cantidad_entradas`). Con un producto o una categoría inactivos no se muestran al público;
  el admin los ve con un aviso. "Ahorra $…" compara contra la comida suelta.
- **Cupones:** el de primera compra viene en la base (20 %): no se crea, no se borra y no cambia de tipo. El canje de entrada arranca
  en 5.000 puntos.
- **Orden:** las flechas mandan la lista completa en un solo pedido, todo o nada, con un renglón de log. Uno nuevo va al final.
- **Log:** guardar un combo deja un solo renglón, con sus productos. Todo cambio y su renglón van en la misma transacción.
- **Orden de bloqueo:** categorías → productos → combos. Al guardar un combo, sus productos se bloquean con `FOR KEY SHARE`: no se
  pueden borrar mientras tanto, pero otros combos los pueden usar a la vez.
- **Cálculos (`api/src/precios/`):** funciones puras, sin base ni Nest, en centavos: `mejorCupon`, `tiene2x1`, `entradasGratis`,
  `calcularDesglose` y `mejorUsoDePuntos` (comprobada contra todas las combinaciones posibles en 300 casos al azar).
- **"Mi cupón"** está en la API; la compra (P5e) no lo pide aparte, porque ya viene en la cuenta.
- **Para P5e:** `calcularDesglose` no controla que alcancen los puntos ni el crédito: lo hace quien reserva, con la cuenta bloqueada.
  Usar `CuponesService.paraCuenta(id, manager)` dentro de la transacción. El cartel dice "Esta función tiene 2x1". El paso de candy
  de la web se ajustó lo mínimo para compilar: se rehace según el prototipo.
- **Para P5f:** la pantalla de Log ya tiene los nombres de lo nuevo, pero sigue leyendo Supabase.
- **Para P5g:** cargar en Neon el candy, los cupones y las imágenes de la galería.

### P5e · Decisiones de implementación (2026-12-26)

**Etapa 1, la API: hecha.** **Etapa 2, las pantallas: hecha.**

- **Rutas:** mapa en `/api/funciones/:id/butacas` y, en vivo, `/butacas/eventos`. `POST /api/reservas/calculo` dice cuánto saldría sin
  reservar. `/api/reservas`: crear, ver, `PUT :id` (lo elegido), `PUT :id/butacas`, `POST :id/cuenta`, `POST :id/pago` y `DELETE`. Las
  compras hechas: `/api/usuarios/yo/compras` (y `/:id/cancelar`) y `POST /api/entradas/buscar` (código + email).
- **Sesión opcional** (`@SesionOpcional()`): sin token se compra como visitante; con uno vencido o falso responde 401, no sigue como
  visitante. La reserva de una cuenta solo la ve su dueño; la de un visitante, quien tenga el id.
- **Huella:** cada cálculo trae un código que lo resume y se manda al pagar. El pago recalcula con la cuenta bloqueada: si dan
  distinto (precio, 2x1, saldo, un producto que se dejó de vender) no cobra y pide confirmar la cuenta nueva.
- **Orden de bloqueo:** función (`FOR SHARE`) → compras (por id) → usuario. Varias personas compran a la vez para la misma función, y
  el admin espera para cancelarla.
- **Vencimiento:** las reservas vencidas no se borran, solo sueltan sus butacas cuando otra persona las pide (cambia lo dicho en el
  Bloque 3). Así se puede volver a reservar con todo lo elegido. Pedir las mismas butacas no estira el tiempo.
- **Si te ganan una butaca**, el error dice cuál (`motivo` y `butacas`) y se conservan las que ya tenías.
- **Mapa en vivo:** manda cuántos segundos le quedan a cada reserva, no la hora, porque el reloj de quien mira puede estar mal. Los
  avisos viven en la memoria del servidor: sirve con uno solo. Con varios haría falta `LISTEN/NOTIFY` de Postgres.
- **Límites por conexión:** 10 reservas cada 10 minutos, además del máximo de butacas por compra. En local casi no hay límite.
- **Edad:** con cuenta se controla al reservar y al pagar; sin cuenta se pide una declaración al pagar.
- **Cancelar:** hasta `horas_cancelacion` antes y sin nada usado. Vuelve como crédito, y la primera compra se recupera.

Etapa 2, las pantallas:

- **Una sola pantalla con pasos:** `/comprar/:id/:paso` (butacas, candy, pago, entrada). El paso va en la dirección, así "Atrás"
  vuelve un paso. La ruta lleva `runGuardsAndResolvers: () => false`: sin eso, Angular preguntaba "¿querés salir?" al cambiar de paso.
- **`CompraEnCurso`** guarda el estado y vive lo que vive la pantalla (`providers` del componente, no de toda la app). En
  `sessionStorage` van solo el id de la reserva, las butacas y los datos escritos: lo demás se le pide a la API al recargar.
- **La web no calcula precios:** muestra la cuenta que manda la API. Los pedidos salen en orden y se descartan las respuestas viejas.
- **`MapaEnVivo`** abre la conexión SSE y descuenta los segundos; lo usan la compra y la ocupación del admin. El admin, con cada
  aviso, vuelve a pedir quién compró: el mapa en vivo es público y no lo dice. La dirección lleva `ngsw-bypass`, porque el service
  worker no debe meterse en una conexión que queda abierta.
- **Login en el medio:** `?volver=/comprar/...` trae de vuelta a la compra y la reserva pasa a la cuenta. Solo se aceptan rutas de la
  compra, para que un enlace armado no mande a otro lado.
- **`ErrorApi`** conserva `motivo` y `butacas`: la pantalla decide por el motivo, no por el texto.
- **Tamaños de letra en `rem`** en los CSS de la compra: las variables `--font-*` están en `em` y se agrandan al anidarse.

### P5f · Decisiones de implementación (2026-12-26)

**Etapa 1, clientes y empleados: hecha.** **Etapa 2, reporte, gráficos, log, prueba de datos ajenos y web sin
Supabase: hecha.**

- **Validación:** un solo código por compra, que sirve en dos sectores (puerta y candy). Cada uno lo usa una sola vez y usarlo en uno
  no lo gasta en el otro. `GET` consulta y `POST` confirma, en `/api/validacion/entrada/:codigo` (empleado de entradas) y
  `/api/validacion/candy/:codigo` (empleado de candy); el admin, en los dos. Vale desde 60 minutos antes de la función hasta que termina.
- **Un solo uso sin bloqueos:** `UPDATE ... WHERE entrada_validada_at IS NULL`. Si confirman dos a la vez, a la segunda no le queda
  ninguna fila para cambiar y responde 409 con quién lo usó y cuándo. Queda en el log, en la misma transacción.
- **Reseñas:** `GET /api/peliculas/:id/resenias` trae todo en un pedido (promedio, la propia, las demás y si puede reseñar). La propia se
  cambia en `/mi-resenia`: no hay un id ajeno para pedir. El autor sale como "Ana P." y no se dice de qué cuenta es cada una.
- **Alertas:** se revisan cuando la persona entra (`POST /api/usuarios/yo/alertas/revisar`), sin tareas programadas: con Render
  dormido no correrían. Usan `precioVigente`, la misma regla de la compra.
- **Datos de prueba:** `npm run datos -w api` crea una función que empieza en media hora y muestra dos códigos para validar, uno con
  candy y otro sin.

Etapa 2:
- **Reportes:** `GET /api/admin/reportes/facturacion`, `/rankings` y `/ocupacion`, con `desde` y `hasta` en días de Argentina. Son SQL a
  mano con parámetros: agrupar y sumar es de la base, y no hay entidades que devolver. Mismas reglas que las funciones SQL 016, 017 y 021.
- **Entradas gratis por 2x1:** cuentan como vendidas y se informan aparte. No están marcadas butaca por butaca: salen de
  `descuento_2x1 / precio_entrada`, que se guardan en la compra.
- **Log:** `GET /api/admin/log` (filtros y páginas) y `/log/usuarios`. Solo lectura: no hay ruta que lo cambie.
- **Datos ajenos:** la regla de lint se reemplazó por `api/test/acceso.e2e-spec.ts`. Le pide a Nest todas las rutas y cada una tiene que
  estar declarada ahí, con quién la usa y de quién es su `:id`; una ruta nueva sin declarar hace fallar la prueba. Controla los 401 y 403,
  que ninguna consulta de otra persona muestre algo de Ana y que nada de lo que haga otra persona cambie sus datos. Lo ajeno responde 404,
  no 403: no se confirma que existe. No abre la ruta de eventos en vivo, porque nunca termina de responder.
- **Web sin Supabase:** se fueron las dos librerías, el servicio y la clave. Los pósteres pasaron a Cloudinary en P5g. El proyecto de
  Supabase se da de baja en P5h: la web publicada en Firebase todavía lo usa.

### P5g · Decisiones de implementación (2026-12-26)

**Etapa 1, datos base y reinicio: hecha.** **Etapa 2, protección: hecha.**

- **Cuándo se reinicia:** 4 horas después del primer cambio (los siguientes no las estiran) o al empezar un día nuevo, lo que llegue
  primero. El día empieza a las 5:00, porque a medianoche todavía hay funciones. Descartados: un cron externo a hora fija y esperar una
  hora sin cambios.
- **Sin tarea a hora fija:** Render apaga el servidor. Se revisa al arrancar, antes de atender el primer pedido, y cada minuto con un
  `setInterval`. La próxima hora está también en memoria: si se consultara la base cada minuto, Neon no podría dormirse.
- **Qué es un cambio:** todo `POST`, `PUT`, `PATCH` o `DELETE` que sale bien, salvo las rutas con `@SinCambios()` (entrar, calcular).
- **El reinicio:** una sola transacción (si falla, queda todo como estaba) y un candado de Postgres, porque al publicar Render tiene dos
  servidores prendidos un rato. Usa la misma carga que `npm run datos`.
- **Qué queda:** las cuentas demo y la del propietario, con sus sesiones, y las imágenes que subió el propietario. Las cuentas registradas se
  borran con sus compras.
- **`MODO_DEMO`:** si falta es "no" y la API no vacía nada. `npm run datos` sigue negándose si la base no es local.
- **Cómo se entera la web:** la API manda el encabezado `X-Demo` en todas las respuestas, también en los errores. Si cambia, la web pide
  `GET /api/demo`. Preguntar cada tanto mantendría despierto al servidor.
- **Pósteres:** los 24 están en `picture-house/base` de Cloudinary. Lo que sube el propietario va a `picture-house/subidas`. La web ya no usa
  nada de Supabase.

**Etapa 2, protección:**
- **Textos:** cada DTO marca sus campos. `@SinInsultos()` pasa solo por la lista de palabras (nombres de personas: no se le mandan a
  OpenAI) y `@Moderado()` pasa por la lista y por OpenAI (reseñas y textos del admin). El pedido a OpenAI lo hace un pipe global después de
  validar, fuera de cualquier transacción.
- **Umbrales propios en todas las categorías** (cambia lo previsto en el Bloque 2, que era "acoso desde 0,6 y el resto lo que marque
  OpenAI"). Motivo: OpenAI marcó por violencia las sinopsis de Terminator 2 y de otras dos películas del catálogo, y el admin no podría ni
  guardarlas. La violencia y las autolesiones como tema no se miran; las amenazas, el odio, el acoso y lo sexual, sí. Medido el
  2026-12-26: pasa todo el catálogo; respuesta típica de 0,3 s, la más lenta 1,3 s.
- **Si OpenAI falla o pasa los 2 s**, el texto se guarda y queda un aviso en el registro del servidor, sin el texto.
- **Emails:** los tapa la API (`an***@gmail.com`), no la web. Enteros solo para el propietario, y para cada persona los suyos. En el log de
  actividad van siempre tapados.
- **Límite general:** 300 pedidos por minuto por persona, sumando todas las rutas. Es el primer guard, antes de tocar la base. Los límites por
  ruta siguen. En P5h, con Vercel adelante, revisar `ip-del-pedido.ts`: si la IP que llega es la de Vercel, todos comparten la cuenta.
- **Borrar fotos:** solo el propietario, de a una y nunca las originales. Si está en uso se rechaza y se dice quién la usa. Un candado sobre
  la fila evita que se borre mientras alguien la elige. En Cloudinary se borran también las copias repartidas (`invalidate`): sin eso, la
  dirección vieja seguía andando.
- **Códigos para probar la validación:** `POST /api/validacion/{entrada|candy}/ejemplo`, solo en la demo. Devuelve uno vigente y sin usar, y si
  no queda crea una compra de ejemplo. Nunca muestra uno de una compra real. No cuenta como cambio de la demo.

### P5h · Decisiones de implementación (2026-12-26)

**Publicada y probada** (2026-12-26). Falta el cierre. Los pasos y las variables están en `docs/PUBLICACION.md`.

- **IP del visitante:** Vercel agrega `x-clave-proxy` con una clave secreta y la API le cree el `x-forwarded-for` solo si coincide. Entrando
  directo a Render se usa la IP de Cloudflare, como antes. Descartado: creerle siempre, porque alcanzaría con inventar una IP por pedido.
- **Entrar directo a Render** queda permitido (Swagger y mapa en vivo).
- **Mapa en vivo:** la web publicada se conecta directo a Render, porque Vercel corta a los 2 minutos los pedidos que reenvía. CORS solo en esa
  ruta y para cualquier sitio: es pública y no dice de quién es cada butaca.
- **Encabezados de seguridad:** `helmet` en la API y a mano en `web/vercel.json`. La política de contenido no deja correr código escrito dentro
  de la página; por eso `inlineCritical` está en `false` en `angular.json` (Angular agregaba uno para cargar el CSS).
- **Firebase:** una página que lleva a la dirección nueva y un service worker con el mismo nombre que el viejo, que borra la copia guardada y
  se da de baja. Sin eso, quien tenía la app instalada seguiría abriendo la vieja.
- **`compartido/` declarado como dependencia** en `web/` y `api/`: Vercel instala solo lo que declara la carpeta que publica, y sin eso la web no
  compilaba. En la raíz no se nota.
- **Orden:** publicar desde `nest`, probar y recién después pasar a `main`. Supabase se borra dos semanas después, con una copia guardada.

### Bloque 6 · División de P5 (2026-12-21)

Se trabaja en una rama aparte (`nest`). La app publicada sigue con Supabase hasta P5h. Cada parte termina con la API y la web
compilando, sus pruebas pasando y lo que hay que probar a mano. Conviene **un chat nuevo por parte**.

| Parte | Qué | Depende de |
|---|---|---|
| **P5a · Base** | Angular a `web/`, `compartido/` (npm workspaces), Nest en `api/`, Postgres en Docker, configuración, TypeORM y la primera migración con todas las tablas, Swagger, formato de errores, registro de actividad (log), ruta de salud. **Primera publicación de la API en Render + Neon** (sin cambiar la web publicada), para encontrar los problemas de infraestructura temprano | — |
| **P5b · Cuentas** | Registro, login, renovación del token, logout, `argon2`, guards de sesión y rol, perfil, personal y roles, cuentas de acceso rápido y de propietario. En Angular: servicio de sesión, interceptor y aviso de "despertando el servidor" | P5a |
| **P5c · Catálogo** | Películas, géneros, salas, funciones (crear, modificar, cancelar con compensación), configuración, imágenes (galería + subida del propietario a Cloudinary). Pantallas del admin y cartelera conectadas | P5b |
| **P5d · Candy y beneficios** | Productos, categorías, combos solo de comida, cupones, puntos, crédito y promociones 2x1 (con su pantalla del admin) | P5c |
| **P5e · Compra nueva** | El flujo del prototipo de P2: reservas, precios en el servidor, SSE, pago, cancelación, entrada con QR, "Mis compras" y "Mi entrada" | P5d |
| **P5f · El resto** | Validación de entradas y candy, reseñas, alertas y notificaciones, reportes, gráficos y log. Regla de ESLint de datos con dueño y la prueba que recorre todas las rutas buscando datos ajenos | P5e |
| **P5g · Demo pública** | Datos base (selección aprobada) e imágenes a Cloudinary, reinicio con su criterio, cartel, cuentas protegidas, moderación (lista + OpenAI), límite de pedidos, aviso en el registro | P5f |
| **P5h · Publicación** | Neon, Render y Vercel definitivos, variables de entorno, publicación automática, prueba completa en producción. Después: baja de Firebase y de Supabase (con copia de la base) | P5g |
