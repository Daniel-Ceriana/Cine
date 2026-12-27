# Hoja de ruta · Etapa portfolio

Segunda etapa del proyecto, después de cerrar el TP. La hoja de ruta anterior (`HOJA_DE_RUTA.md`, S1 a S15) quedó
completa. Esta carpeta (`docs/`) se sube al repositorio desde el 2026-12-21 (antes estaba en `.gitignore`).

**Objetivo:** que el repositorio sirva como proyecto de portfolio, sin tocar el alcance del TP, y **aprender cómo
funciona cada cosa que se agrega** (por eso cada sesión empieza con un plan y con opciones, no con código).

## Estado

| Sesión | Qué | Estado |
|--------|-----|--------|
| P0 | Separar el alcance del TP (`docs-tp/`) del README de portfolio | ✔ Hecha (README raíz provisorio) |
| P1 | Bugs visuales y recorrida de todas las pantallas | ✔ Hecha (2026-12-21; detalle en `RECORRIDA_P1.md`) |
| P2 | Diseñar el paso a paso de la compra (entradas, combos y 2x1): prototipos HTML; se programa en P5 | ✔ Diseño aprobado (2026-12-21) |
| P3 | Pruebas automáticas, parte 1: base y funciones puras | ✔ Hecha (2026-12-21): 107 pruebas en 10 archivos |
| P4 | Plan del backend en NestJS (reemplazo de Supabase): `docs/PLAN_BACKEND.md` | ✔ Hecha (2026-12-21) |
| P5a | NestJS · Base: `web/` + `api/` + `compartido/`, Docker, TypeORM, primera publicación de la API | ✔ Hecha (2026-12-22): API en https://cine-qm2s.onrender.com/api/docs |
| P5b | NestJS · Cuentas: login, tokens, guards, roles, cuentas de acceso rápido | ✔ Hecha (2026-12-23): publicada en Render y probada a mano |
| P5c | NestJS · Catálogo: películas, salas, funciones, configuración, imágenes | ✔ Hecha (2026-12-26): publicada en Render y probada a mano |
| P5d | NestJS · Candy y beneficios: productos, combos, cupones, puntos, crédito, 2x1 | ✔ Hecha y publicada (2026-12-26) |
| P5e | NestJS · Compra nueva (prototipo de P2), mapa en vivo con SSE | ✔ Hecha y publicada (2026-12-26): API y pantallas |
| P5f | NestJS · Validación, reseñas, alertas, reportes, gráficos y log | ✔ Hecha y publicada (2026-12-26), en dos etapas |
| P5g | NestJS · Demo pública: datos base, reinicio, moderación, límites | ✔ Hecha (2026-12-26), en dos etapas: reinicio de la demo y protección. Publicada |
| P5h | NestJS · Publicación definitiva y baja de Firebase y Supabase | En curso. Publicada en https://picture-house-cine.vercel.app desde `main`, y Firebase ya redirige (2026-12-26). Falta la copia y la baja de Supabase (`docs/PUBLICACION.md`) |
| P6 | Usuarios de demostración con ingreso rápido | Se hace dentro de P5b y P5g |
| P7 | Reseteo periódico de los datos de demostración (con fechas que se corren) | Se hace dentro de P5g |
| P8 | Pruebas automáticas, parte 2: reglas del backend (permisos y reglas de negocio) | ✔ Hecha dentro de P5: 159 unitarias y 229 de punta a punta (revisado el 2026-12-27) |
| P9 | Pruebas automáticas, parte 3: servicios y componentes de Angular | ✔ Hecha (2026-12-27): 224 pruebas de la web y 5 recorridos en el navegador. En `main`, con el CI en verde |
| P10 | CI con GitHub Actions | ✔ Hecho (2026-12-26). Corre en GitHub en unos 2 minutos, y `main` no se puede borrar ni reescribir (`docs/PUBLICACION.md`, paso 5) |
| P11 | Escáner de QR con la cámara | ✔ Hecho (2026-12-26): publicado en `main` con el primer pull request |
| P12 | README de portfolio | ✔ Hecho (2026-12-27): GIFs de la compra y del mapa en vivo (`npm run gifs`), versión en inglés y licencia MIT |

**Orden decidido (2026-12-17), por dependencias:**
- P1 y P2 primero: arreglan lo que se ve y la compra, que es el flujo central. Si se probaran antes los componentes,
  habría que reescribir las pruebas.
- P3 no depende del backend (pipes y utilidades), así que se puede hacer antes de la migración.
- P4 y P5 (NestJS) van antes de los usuarios demo, el reseteo y las pruebas del backend, porque cambian **dónde** viven
  las reglas (hoy en funciones SQL + RLS de Supabase) y **cómo** se programa una tarea periódica. Hacer P6 a P9 sobre
  Supabase sería trabajo que después se rehace.
- P10 (CI) corre las pruebas de P3, P8 y P9; P11 (QR) lleva su propia prueba; P12 (README) va al final porque usa el
  badge del CI, los GIFs y todo lo anterior.

> Las sesiones que antes se llamaban P1 a P6 (pruebas, CI, QR, README) ahora son P3 y P8 a P12.

## Pendiente al publicar

Los pasos, las variables y las pruebas en producción están en `docs/PUBLICACION.md`. **`MODO_DEMO=si` vacía la base de Neon.**

## Dónde está cada cosa

- `README.md` (raíz): presentación del proyecto. Se completa en P12. Capturas en `docs/capturas/`.
- `docs-tp/README-TP.md`: el README largo del TP (arquitectura, decisiones, base de datos, seguridad, despliegue).
- `docs-tp/REQUERIMIENTOS.md` y `docs-tp/Requerimientos.odt`: alcance académico. **No se editan** salvo para
  corregir enlaces (es el registro de lo que pidió la facultad).
- **Estructura desde P5a (npm workspaces):** `web/` (Angular; desde P5f usa solo la API), `api/` (NestJS) y
  `compartido/` (solo tipos que usan las dos). `docker-compose.yml` en la raíz levanta el Postgres local. Cómo levantar
  todo: `README.md`. Qué hay publicado y dónde: `docs/PUBLICACION.md`.
- `supabase/` (se sube): scripts SQL numerados, hasta `021_ocupacion_por_horario.sql`. Quedan de referencia hasta P5h.
- `docs/PLAN_BACKEND.md`: **el plan de NestJS** (decisiones de P4 con sus alternativas, inventario, división de P5).
- `docs/backend/`: esquema real de la base, catálogo exportado y la selección de datos base aprobada.
- `docs/maquetas/compra/completo.html`: el prototipo aprobado de la compra (P2), que se programa en P5e.
- `api/.env`: secretos del backend (no se sube; el modelo está en `api/.env.example`).
- `docs/` (se sube desde el 2026-12-21): esta hoja de ruta, la anterior, `GUION_DEFENSA.md`, el plan del backend, las
  maquetas y los datos de prueba.
- Estado de las herramientas: `ng test` ya existe con el builder `@angular/build:unit-test` (Vitest + jsdom en
  `devDependencies`). Desde P3 hay 107 pruebas propias en 10 archivos. Desde la etapa 2 de P5g son 165 en 20 archivos, y la API tiene 159
  unitarias (Vitest) y 229 e2e (`npm run test:e2e -w api`, necesita la base levantada y usa una aparte, `cine_pruebas`); `npm test` en la raíz corre las dos partes.

## Reglas de trabajo (valen para todas las sesiones)

1. **Preguntar antes de diseñar.** Mostrar opciones con sus pros y contras y esperar mi elección.
2. **Mostrar el plan y esperar mi "dale"** antes de escribir archivos.
3. **Explicar cómo funciona** lo que se agrega (qué es, por qué se eligió, cómo se lee un test o un workflow). Quiero
   poder contarlo. Al terminar cada sesión, dejar un resumen corto de "qué aprendimos" en esta hoja.
4. **Tecnologías nuevas: se pueden sumar si tienen sentido, pero caso a caso.** Ya no es un TP, así que se pueden
   ampliar las integraciones (por ejemplo NestJS), pero cada una se presenta con ventajas y desventajas y la apruebo
   yo antes de instalarla. Ya aprobadas: qrcode, jsPDF, jsQR,
   @angular/pwa, write-excel-file, chart.js, Firebase Hosting. Para P5 (aprobadas en P4): NestJS, TypeORM + pg,
   @nestjs/jwt, argon2, class-validator, class-transformer, @nestjs/swagger, @nestjs/config, @nestjs/throttler, cloudinary,
   y los servicios Neon, Render, Vercel, Cloudinary y la API de moderación de OpenAI. Las herramientas de prueba que ya están en el proyecto
   (Vitest, jsdom, `ng test`) se pueden usar sin preguntar.
5. Código explicable y del mismo estilo que el existente (standalone, signals, `@Service()`, `@if/@for`, español
   rioplatense en textos y comentarios). Mirar un archivo parecido antes de escribir uno nuevo.
6. **No hacer commits.** Yo decido cuándo. Verificar con `ng build` (y `ng test` cuando haya pruebas) y decirme qué
   tengo que probar a mano en el navegador y contra el backend; Claude solo puede compilar y correr pruebas locales.
7. Lo que tiene que cumplirse siempre vive del lado del servidor (hoy: restricciones, triggers, funciones SQL y RLS en
   Supabase; después de P5: lo que se decida en P4); Angular solo muestra y avisa. Los datos del backend nunca se
   guardan en el service worker.
8. Al terminar cada sesión: actualizar el estado de esta hoja; actualizar `README.md` si cambia algo visible; **no tocar**
   `docs-tp/` salvo enlaces rotos. Si se agrega un script SQL, numerarlo en `supabase/` (lo ejecuto yo).

## Bloque de contexto para pegar al abrir un chat nuevo

```
Este es el proyecto "Picture House" (sistema de venta de entradas para un cine, Angular 22; hoy con Supabase, en migración a NestJS). Empezó como TP de
Programación IV (UTN FRA) y ya está cerrado: su alcance quedó en docs-tp/ (README-TP.md y REQUERIMIENTOS.md, no se editan).
Ahora estamos en la etapa de portfolio. Leé docs/HOJA_DE_RUTA_PORTFOLIO.md: ahí están las sesiones, el estado y las reglas.

Cómo trabajamos:
1. Preguntame y dame opciones antes de diseñar. Quiero aprender cómo funciona cada cosa que se agrega.
2. Mostrame el plan y esperá mi "dale" antes de escribir archivos.
3. Se pueden sumar tecnologías nuevas si tienen sentido, pero presentame ventajas y desventajas y esperá mi aprobación.
4. Código explicable y del mismo estilo que el existente. No hagas commits.
5. Verificá con "ng build" (y "ng test" si corresponde) y decime qué tengo que probar yo en el navegador y en el backend.

Estilo ya decidido (no reabrir): standalone, signals, Signal Forms, @if/@for, servicios con @Service(), un solo
app.routes.ts, guards canMatch, carga diferida; CSS propio con variables en web/src/styles.css; reglas críticas del lado del
servidor (hoy funciones SQL SECURITY DEFINER + RLS activa, scripts numerados en supabase/); accesibilidad (sin <main>
propio en las pantallas, botones de 44 px, role="alert" en errores); textos y comentarios en español rioplatense.

Si la sesión es de P5: leé también docs/PLAN_BACKEND.md (decisiones ya tomadas, no reabrirlas sin motivo).

Sesión de hoy: <P5a / P5b / ...> (ver el prompt en la hoja de ruta).
```

---

## P1 · Bugs visuales y recorrida de todas las pantallas

**Meta:** arreglar los problemas visuales conocidos y, de paso, **recorrer todas las pantallas** para armar la lista
completa de lo que hay que cambiar antes de seguir.

**Conocidos hasta ahora**
- En la pantalla del cine (mapa de butacas / sala) queda cortado un costado.

**Preguntas que hay que resolver antes de programar**
- En qué anchos se revisa (celular ~360 px, tablet, escritorio) y en qué navegadores.
- Si los problemas que salgan en la recorrida se arreglan en esta sesión o se anotan y se reparten (por ejemplo, lo de
  la compra va a P2).
- Si algún arreglo pide cambiar el diseño (no solo el CSS): ahí se muestran opciones.

**Qué tiene que quedar**
- Una lista de verificación por pantalla y por rol (visitante, cliente, empleado de entradas, empleado de candy, admin),
  con lo que se encontró y si se arregló o a qué sesión va.
- Los arreglos hechos, explicando la causa de cada uno (por ejemplo un ancho fijo, un `overflow`, un grid que no se
  achica).

**Prompt**
```
Sesión P1 — Bugs visuales y recorrida de todas las pantallas.
Objetivo: arreglar el corte del costado en la pantalla del cine (mapa de butacas) y recorrer TODAS las pantallas para
armar la lista de lo que hay que cambiar.
IMPORTANTE: recordame ir revisando todos los apartados uno por uno. Armá una lista de verificación por rol (visitante,
cliente, empleado de entradas, empleado de candy, admin) y por pantalla, y andá preguntándome qué veo en cada una antes de
pasar a la siguiente.
Quiero entender la causa de cada bug (no solo el parche). Preguntame antes de diseñar: qué anchos y navegadores revisamos y
qué se arregla ahora y qué se anota para otra sesión. Mostrame el plan y esperá mi "dale".
Criterios: `ng build` pasa; los arreglos respetan las variables de src/styles.css y la accesibilidad (botones de 44 px).
```

---

## P2 · Rehacer el paso a paso de la compra (entradas, combos y 2x1)

**Meta:** que comprar sea intuitivo de punta a punta: elegir función, butacas, combos y pagar, con una navegación clara y
con los combos y los 2x1 bien integrados. Hoy el flujo es tosco, la navegación es poco intuitiva y la integración de los
combos con los 2x1 no está buena.

**Anotado en la recorrida de P1 (ver `docs/RECORRIDA_P1.md`, hallazgos 9 y 10)**
- Tarjetas de combo: muy altas y la relación imagen / texto no deja entender a simple vista qué trae cada combo.
- En el celular, elegir candy es tosco y "Tu compra" queda abajo de todo, lejos de lo que se está eligiendo.

**Decidido (2026-12-21)**
- La compra **no se rehace en Supabase**: P2 define el flujo con prototipos HTML (`docs/maquetas/compra`) y se programa en P5,
  ya sobre NestJS.
- Pasos numerados con una barra fija abajo (total, tiempo y siguiente).
- Nada de lo elegido se pierde: "Atrás" vuelve un paso, recargar retoma la compra, y si falla el pago o vence la reserva se
  puede seguir.
- **Flujo elegido:** Butacas → Candy → Pago → Entrada. Los combos son solo de comida y el 2x1 se descuenta solo de las
  entradas. Prototipo de referencia: `docs/maquetas/compra/completo.html` (`flujo.html?v=B` es la alternativa descartada).
- El arreglo de los problemas de abajo también espera a NestJS (no se toca la compra actual).

**Reglas que muestra el prototipo (aprobadas, 2026-12-21)**
- 2x1: de cada 2 butacas, una entrada es gratis; el recargo VIP se paga siempre. El admin elige los días.
- 2x1 y cupón no se suman: se aplica el que deja el total más bajo, y se explica cuál y por qué.
- Puntos y crédito: dos interruptores iguales en el Pago. "Usar mis puntos" elige solo la combinación que deja el total más
  bajo (a igual total, la que gasta menos puntos) y "Elegir qué pago con puntos" permite cambiarla. El resumen separa el total
  de la compra de cómo se paga (puntos, cupón, crédito) y termina en "Pagás ahora". Descartados: botones − / + (parecía que se
  agregaban entradas) y elegir dinero o puntos en cada renglón (`completo.html?p=B`).
- Los puntos se eligen en el paso de Pago. Pagan las entradas que el 2x1 no regaló y los productos con costo en puntos; no
  pagan combos ni el recargo VIP. El cupón se calcula sobre lo que queda en dinero.
- El crédito se aplica al final. Se gana 1 punto por cada peso pagado en dinero (como hoy).
- Con cuenta de un menor en una película con restricción no se pasa del primer paso; sin cuenta se pide la declaración.
- Los datos de quien compra sin cuenta se piden en el Pago (hoy se piden al elegir butacas). Se puede iniciar sesión ahí sin
  perder lo elegido.

**Para tener en cuenta en P4 (modelo de datos)**
- Los combos dejan de incluir entradas (`combos.cantidad_entradas`), y hacen falta las promociones 2x1 por día.
- Hoy la base pide nombre y email al reservar: en el flujo nuevo la reserva se hace antes de tener esos datos.
- Iniciar sesión a mitad de la compra tiene que pasar la reserva a esa cuenta.
- Hoy el 2x1 no existe en la app: solo hay combos, y cada uno exige al menos una entrada y un producto.

**Problemas de la compra actual (revisada en P2; el flujo nuevo tiene que resolverlos)**
- Si falla el pago por cualquier motivo, o vence la reserva, se borran butacas, combos y candy.
- Al recargar se pierde todo y las butacas propias quedan tomadas hasta que vence la reserva.
- "Atrás" del navegador saca de la compra en vez de volver un paso.
- Si se eligen menos butacas, se sacan combos y el aviso no se ve (se muestra en un paso que ya no está en pantalla).
- La edad de la cuenta se calcula un día adelantada (la fecha de nacimiento se lee en UTC): la pantalla deja avanzar el día
  anterior al cumpleaños. La base vuelve a controlarlo al reservar.
- El combo se elige después de las butacas, y en el resumen la entrada se cobra y después se resta.
- En el celular, el paso del candy mide ~6100 px y el botón para seguir está al final.

**Preguntas que hay que resolver antes de programar**
- Cómo se ve el paso a paso: pasos numerados (stepper) con "Volver / Siguiente", una sola página con secciones, o un
  carrito lateral que se va llenando. Qué pasa con el botón "atrás" del navegador y con recargar la página a mitad.
- Dónde entran los combos: un paso propio, sugeridos según la cantidad de entradas, u opcionales en el resumen.
- Cómo se muestran los 2x1 y las promociones: cuándo se aplican, cómo se explica el descuento y qué pasa si cambio la
  cantidad de entradas después de elegir el combo.
- Qué se mantiene de las reglas actuales (reserva temporal de butacas, puntos, crédito) y qué cambia. Las reglas de
  negocio siguen del lado del servidor.
- Si alguna parte usa Angular Material u otra librería (se decide caso a caso).

**Qué tiene que quedar**
- Un diagrama del flujo nuevo (pantallas y transiciones) aprobado antes de programar.
- El flujo implementado, con mensajes claros de error y de "falta completar".
- La lista de qué cambió respecto del flujo del TP (para el README).

**Prompt**
```
Sesión P2 — Rehacer el paso a paso de la compra (entradas, combos y 2x1).
Objetivo: rediseñar el flujo de compra de punta a punta (función → butacas → combos/candy → resumen → pago simulado) para que
la navegación sea intuitiva y los combos y los 2x1 estén bien integrados.
Antes de proponer nada, revisá cómo funciona hoy (componentes de compra, servicios y funciones SQL que intervienen) y
contame los problemas que ves. Preguntame antes de diseñar: forma del paso a paso, dónde entran los combos, cómo se
muestran y aplican los 2x1, qué pasa con "atrás" y con recargar. Dame opciones con pros y contras, mostrame un diagrama del
flujo y esperá mi "dale".
Criterios: `ng build` pasa; las reglas (reserva de butacas, precios, promociones) se siguen validando en el servidor;
accesibilidad y estilo visual existentes (.btn, .ticket, .chip).
```

---

## P3 · Pruebas automáticas, parte 1: base y funciones puras

**Meta:** entender qué hay para probar y dejar andando la primera prueba de punta a punta.

**Hecho (2026-12-21)**
- Se borraron los 10 `.spec.ts` de la plantilla (8 de sus 11 pruebas fallaban y ninguna probaba reglas propias).
- Pruebas nuevas, al lado de cada archivo: `utilidades/` (fechas, precio y preventa, períodos, reporte, gráficos, estado de
  película, orden, detalle del log), `pipes/comunes/` y `modelos/sala-plantilla`.
- Criterio: las reglas que importan con sus casos límite, no un porcentaje de cobertura.
- Se comprobó que fallan cuando se rompe una regla (11 cambios a propósito) y que no dependen de la zona horaria de la
  computadora (Argentina, Tokio y Los Ángeles).
- Para correrlas: `npm test` (se queda mirando los cambios) o `npx ng test --watch=false` (una sola vez).

**Preguntas que hay que resolver antes de programar**
- ¿Qué se prueba primero: funciones puras (pipes, `fechas-ar`, `precio-funcion`, `periodos`) o servicios?
- Estilo de las pruebas: ¿una por pipe/función con varios casos (tabla de casos) o una por comportamiento?
- ¿Se borran los 10 `.spec.ts` de la plantilla que no prueban nada real o se reemplazan de a uno?
- ¿Cuánta cobertura es razonable para un proyecto de portfolio y cómo se mide (`ng test --coverage`)?

**Qué tiene que quedar**
- `ng test` corriendo en limpio, sin pruebas rotas de la plantilla.
- Pruebas de las utilidades y los pipes más importantes (los de dinero, fechas en hora argentina, estados de compra).
- Una explicación de cómo se ve una prueba (describe / it / expect), qué es Vitest y qué hace jsdom.

**Prompt**
```
Sesión P3 — Pruebas automáticas, parte 1 (base y funciones puras).
Objetivo: dejar `ng test` funcionando y escribir las primeras pruebas reales sobre funciones puras (pipes/ y utilidades/).
Quiero entender cómo funciona cada cosa: explicame qué es Vitest, jsdom, describe/it/expect, y cómo se lee el resultado.
Ya existe: builder @angular/build:unit-test, vitest y jsdom en devDependencies, 10 .spec.ts de la plantilla.
Preguntame antes de diseñar: qué probamos primero, cómo escribimos los casos, qué hacemos con los .spec.ts de plantilla y
qué cobertura buscamos. Mostrame el plan y esperá mi "dale".
Criterios: `ng test` pasa; las pruebas nuevas tienen nombres en español que se entienden solas.
```

---

## P4 · Plan del backend en NestJS (reemplazo de Supabase)

**Meta:** decidir, con fundamentos, cómo sería un backend propio en NestJS que reemplace a Supabase, y dejar un plan
por etapas listo para P5. Esta sesión **no programa**: produce diagramas, decisiones y alcance.

**Qué ofrece hoy Supabase y hay que resolver (inventario a confirmar en la sesión)**
- Autenticación (registro, login, sesión, roles en `profiles`).
- Base PostgreSQL con funciones SQL `SECURITY DEFINER`, triggers, restricciones y RLS (`supabase/000` a `021`).
- Storage (pósters e imágenes).
- Realtime (mapa de butacas en vivo).
- La API que hoy Angular consume directamente con `supabase-js`.

**Preguntas que hay que resolver antes de diseñar**
- Alcance: ¿se reemplaza todo Supabase o se conserva algo (por ejemplo, seguir usando su Postgres o su Storage como
  servicios)? ¿Qué se gana y qué se pierde en cada caso (para aprender y para mostrar)?
- Base de datos y acceso: Postgres propio o administrado (Neon, Railway, Supabase solo como base…), y ORM o consultas
  (Prisma, TypeORM, Drizzle, SQL directo). Qué pasa con las funciones SQL y los triggers actuales: ¿se mantienen en la base
  o la lógica pasa a servicios de NestJS? ¿Cómo se evita la doble compra (transacciones, bloqueos, restricciones)?
- Autenticación y autorización: JWT propio (Passport), sesiones o un proveedor externo; guards y roles en NestJS;
  qué reemplaza a la RLS.
- Tiempo real: WebSockets (gateway de NestJS / Socket.IO) o Server-Sent Events para el mapa de butacas.
- Archivos: dónde van las imágenes (disco, S3/R2, Cloudinary, Firebase Storage…).
- Tareas programadas: `@nestjs/schedule` (sirve para P7, el reseteo de la demo, y para el vencimiento de reservas).
- Contrato de la API: REST o GraphQL, validación (DTOs con class-validator), documentación (Swagger/OpenAPI),
  manejo de errores y mensajes en español.
- Estructura del repositorio: monorepo (Angular + Nest en el mismo repo, ¿con Nx o con carpetas?) o repos separados.
- Despliegue: dónde corre Nest (Render, Railway, Fly.io, Cloud Run…), costos, el "dormido" de los planes gratis y cómo
  afecta a la demo.
- Migración de datos y convivencia: ¿se migra de golpe o por módulos, con Supabase funcionando en paralelo?
- Pruebas del backend (Jest/Vitest, pruebas e2e de la API) y cómo encajan con P8 y P10.

**Anotado para el modelo de datos nuevo**
- `profiles.tipo_sangre`, `profiles.color_ojos` y `profiles.dias_vacaciones` ya no se usan (se sacaron del registro y de
  "Mis datos" en P1, 2026-12-17). No pasan al modelo nuevo y no se migran sus datos.
- **La base real no coincide del todo con los scripts de `supabase/`:** en la base, `profiles.rol` es un enum
  `user_role`, pero `000_tablas_base.sql` lo crea como `text` con `check`. Para el inventario de P4 hay que leer el
  esquema real de la base (no solo los scripts) y buscar otras diferencias de este tipo.

**Qué tiene que quedar**
- Diagrama de la arquitectura actual (Angular ↔ Supabase) y de la propuesta (Angular ↔ NestJS ↔ Postgres, archivos y
  tiempo real).
- Modelo de datos y módulos de Nest (por ejemplo auth, usuarios, películas, salas, funciones, butacas, compras, candy,
  puntos y crédito, reportes, validación de entradas).
- Lista de endpoints y eventos de tiempo real, con la llamada actual de `supabase-js` que reemplaza cada uno.
- Decisiones tomadas con sus alternativas descartadas (para el README y para poder defenderlas).
- Alcance y división de P5 en sub-sesiones (P5a, P5b…) con el orden de migración y los riesgos.

**Prompt**
```
Sesión P4 — Plan del backend en NestJS (reemplazo de Supabase).
Objetivo: planificar (sin programar) un backend en NestJS que reemplace a Supabase. Quiero aprender cómo se diseña un
backend: módulos, controladores, servicios, DTOs, guards, persistencia, tiempo real y despliegue.
Primero hacé un inventario de lo que usa hoy la app de Supabase (auth, tablas, funciones SQL, triggers, RLS, storage, realtime
y cada llamada de supabase-js en src/) y mostrámelo.
Después preguntame, por bloques y con opciones, ventajas y desventajas: alcance (todo o parte de Supabase), base y ORM,
autenticación y roles, qué reemplaza a la RLS y a las funciones SQL, tiempo real, archivos, tareas programadas, REST/GraphQL y
documentación, estructura del repo, despliegue y estrategia de migración. Cada tecnología nueva la apruebo yo.
Entregables: diagramas (Mermaid) de la arquitectura actual y la propuesta, módulos y modelo de datos, tabla de endpoints contra
las llamadas actuales, decisiones con alternativas descartadas y la división de P5 en sub-sesiones. Esperá mi "dale" en cada
bloque.
```

---

## P5 · Integrar el backend en NestJS

**Meta:** implementar el plan de P4 y conectar Angular al backend nuevo, por etapas, sin dejar la app rota entre una
etapa y la siguiente. La división concreta (P5a, P5b…) sale de P4; esto es un esquema.

**Esquema tentativo (se ajusta en P4)**
- Base del proyecto Nest, configuración, conexión a la base y primer módulo de punta a punta.
- Autenticación y roles; reemplazo del login de Supabase en Angular.
- Catálogo (películas, salas, funciones) y archivos.
- Compra: reserva de butacas, precios, combos y 2x1, puntos y crédito (con el flujo nuevo de P2).
- Tiempo real del mapa de butacas.
- Empleados (validación de entradas y candy) y admin (reportes, gráficos, Excel y PDF).
- Despliegue del backend y baja de lo que ya no se use de Supabase.

**Preguntas que hay que resolver en cada sub-sesión**
- Qué se migra, cómo conviven el código viejo y el nuevo, y cómo se verifica que la pantalla sigue andando igual.
- Qué pruebas del backend se escriben en el momento (las de reglas críticas no deberían esperar a P8).

**División decidida en P4 (2026-12-21)** — detalle en `docs/PLAN_BACKEND.md`, bloque 6. Se trabaja en la rama `nest`; la app
publicada sigue con Supabase hasta P5h. Un chat nuevo por parte.

**Prompt**
```
Sesión P5<x> — Integrar el backend en NestJS: <parte según el plan de P4>.
Objetivo: implementar esta parte del plan de P4 y conectar las pantallas de Angular que la usan.
Leé la sección P4 de la hoja de ruta (decisiones, diagramas y endpoints) antes de proponer nada. Explicame cada pieza de Nest
que agregamos (módulo, controlador, servicio, DTO, guard…) y por qué. Preguntame si algo no quedó decidido en P4, mostrame el
plan de esta parte y esperá mi "dale".
Criterios: `ng build` y el build de Nest pasan; la app no queda rota al terminar; decime qué probar a mano y cómo levantar el
backend en local.
```

---

## P6 · Usuarios de demostración con ingreso rápido

**Meta:** que cualquiera que entre a la demo pueda recorrer la app con cada rol sin registrarse, con botones de ingreso
rápido.

**Rehecho en P5b (2026-12-23):** en la rama `nest` los botones entran sin contraseña por la API. Lo que sigue describe la versión
anterior, la de Supabase.

**Ya existe una versión rápida (P1, 2026-12-17) — queda EN REVISIÓN acá**
- Botones "Acceso rápido" en `/login` (cliente, empleado de entradas, empleado de candy, admin), **solo con `ng serve`**
  (`isDevMode()`), para poder probar todo. Cuentas `rapido-*@example.com` con contraseña `Prueba1234`, creadas por
  `docs/datos-prueba/p1_cargar_datos_prueba.sql` (el cliente arranca con 500 puntos, $5.000 y una compra pasada).
- Las credenciales quedan escritas en `login.ts` aunque no se dibujen en producción.
- **Lo que quiero a futuro:** que personas reales puedan entrar a la demo publicada y recorrer y probar TODO,
  incluidos todos los apartados del admin, y que después todo se restablezca solo (P7). Es decir: no alcanza con
  bloquear acciones; hay que pensar cómo dejar usar el admin sin que una persona le rompa la demo a otra (aislamiento,
  reseteo frecuente, qué se protege igual: datos de usuarios reales, cuentas demo, contraseñas).

**Preguntas que hay que resolver antes de programar**
- Qué usuarios: uno por rol (cliente, empleado de entradas, empleado de candy, admin) y si el cliente demo arranca con
  compras, puntos y crédito ya cargados para que se vea todo.
- Cómo se ingresa: botones "Entrar como…" en la pantalla de login, un selector o un banner de "modo demo".
- Qué puede hacer cada usuario demo: todo (y P7 limpia después) o se bloquean acciones destructivas (borrar películas,
  cambiar la contraseña, borrar la cuenta). Dónde se hace el bloqueo (en el servidor, nunca solo en la pantalla).
- Seguridad: las contraseñas demo son públicas; cómo se evita que alguien las cambie o use el admin demo para romper la
  demo o ver datos de usuarios reales.
- Si se activa solo en el despliegue de demo (variable de entorno) o siempre.

**Anotado en P2**
- La parte de la compra se programa según el prototipo aprobado (`docs/maquetas/compra/completo.html`) y las reglas de la
  sección P2. Incluye las promociones 2x1 y su pantalla de admin, y los combos solo de comida.

**Anotado en P1**
- Sin `supabase-js`, el paquete inicial mide 315 kB (en P1 eran 515, con un aviso a los 500): el límite de `angular.json` ya no se
  pasa. Falta decidir si se lo baja.

**Qué tiene que quedar**
- Los usuarios demo creados de forma reproducible (script o semilla, no a mano).
- Los botones de ingreso rápido, accesibles y con el estilo existente.
- Las restricciones del lado del servidor y su explicación.

**Prompt**
```
Sesión P6 — Usuarios de demostración con ingreso rápido.
Objetivo: que cualquiera pueda entrar a la demo con un usuario de cada rol (cliente, empleado de entradas, empleado de candy,
admin) con un botón, sin registrarse.
Preguntame antes de diseñar: qué usuarios y con qué datos arrancan, cómo se ve el ingreso rápido, qué acciones se bloquean a
los usuarios demo y dónde se bloquean (servidor), y si se activa solo en el despliegue de demo. Dame opciones con pros y
contras, mostrame el plan y esperá mi "dale".
Criterios: los usuarios demo se crean con un script reproducible; ninguna restricción depende solo de la interfaz; no se
publican datos de usuarios reales.
```

---

## P7 · Reseteo periódico de los datos de demostración

**Meta:** que cada cierto tiempo la demo vuelva a un estado conocido (películas, salas, funciones, combos, compras de
los usuarios demo…), para que si alguien edita o borra algo probando no quede rota. El reseteo además **corre las fechas**
para que siempre haya funciones disponibles en los próximos días.

**Preguntas que hay que resolver antes de programar**
- Cada cuánto: todos los días a una hora fija, cada N días, y si además hay un botón "Restablecer demo" para el admin.
- Qué se resetea: catálogo, funciones, candy, promociones, compras y puntos de los usuarios demo. Qué pasa con los usuarios
  reales que se hayan registrado y sus compras (¿se borran, se conservan, o no se permite registrarse en la demo?).
- Cómo se generan las funciones: fechas relativas a "hoy" (por ejemplo, los próximos 7 días con horarios fijos), en hora
  argentina, y qué pasa con las funciones que ya pasaron.
- Imágenes: si los pósters también se restauran (por si alguien los cambia).
- Mecanismo: tarea programada del backend (`@nestjs/schedule`), un cron externo (GitHub Actions programado, cron del
  hosting) o de la base; qué pasa si el servidor está "dormido" a la hora del reseteo.
- Qué ve quien está usando la app justo cuando se resetea (reservas en curso, sesión abierta).

**Qué tiene que quedar**
- Una semilla de datos de demo versionada en el repo (la misma que se usa para levantar el proyecto en local).
- La tarea de reseteo, que sea idempotente (correrla dos veces deja lo mismo) y deje registro de cuándo corrió.
- La explicación de cómo funciona un cron y cómo se probó.

**Prompt**
```
Sesión P7 — Reseteo periódico de los datos de demostración.
Objetivo: que cada cierto tiempo se restauren películas, funciones, candy, promociones y datos de los usuarios demo a un estado
conocido, y que las funciones se regeneren con fechas relativas a hoy para que siempre haya funciones disponibles.
Quiero entender cómo funciona una tarea programada (cron) y cómo se hace un reseteo seguro e idempotente. Preguntame antes de
diseñar: frecuencia, qué se resetea y qué pasa con los usuarios reales, cómo se generan las fechas (hora argentina), si se
restauran las imágenes, qué mecanismo usamos (y qué pasa si el servidor duerme) y qué ve alguien que está usando la app en ese
momento. Dame opciones con pros y contras, mostrame el plan y esperá mi "dale".
Criterios: la semilla vive en el repo; el reseteo se puede correr a mano para probarlo; no toca datos que no sean de demo sin
que yo lo haya decidido.
```

---

## P8 · Pruebas automáticas, parte 2: reglas del backend

**Meta:** probar lo que más importa: que el servidor cumpla las reglas aunque la interfaz falle. Es lo que más luce en
un portfolio (los permisos se demuestran con pruebas, no con palabras). Se hace sobre el backend que quede después de P5.

**Preguntas que hay que resolver antes de programar**
- Dónde corren: base de pruebas separada, base local (Docker) o en memoria; cómo se cargan los datos (¿con la semilla de P7?).
- Qué herramienta: la que se haya elegido en P4 para el backend (pruebas e2e de la API de Nest, por ejemplo con
  Supertest) y, si quedan reglas en SQL, también pruebas de la base.
- Qué reglas entran primero. Propuesta: no hay doble compra de una butaca; un visitante no ve compras, perfiles ni el log;
  un cliente no ve las compras de otro; solo el admin escribe el catálogo; las acciones de admin rechazan a un cliente;
  buscar una entrada da el mismo error si el código y el email no coinciden; la cancelación devuelve crédito; los 2x1 y
  los combos se calculan bien; los usuarios demo no pueden hacer lo que se les bloqueó en P6.
- Cómo se simula cada rol (tokens de prueba).

**Qué tiene que quedar**
- Un conjunto de pruebas que se pueda correr con un comando y que falle si alguien rompe un permiso o una regla.
- Explicación de cómo se simula un rol y por qué la prueba es válida.

**Prompt**
```
Sesión P8 — Pruebas automáticas, parte 2 (reglas del backend).
Objetivo: probar de forma automática las reglas críticas del servidor: doble compra, permisos por rol (visitante, cliente,
empleado, admin), acciones de administración, búsqueda de entradas, cancelación con crédito, combos y 2x1, y restricciones de
los usuarios demo.
Leé en la hoja de ruta qué se decidió en P4 y P5 (dónde viven las reglas y con qué se prueba el backend).
Quiero aprender cómo se prueba un backend y cómo se simula cada rol. Preguntame antes de diseñar: dónde corren las pruebas,
qué herramienta usamos (si es nueva la apruebo yo), qué reglas entran primero y cómo se crean los datos y usuarios de prueba.
Dame opciones con pros y contras, mostrame el plan y esperá mi "dale". No las corras contra datos reales sin avisarme.
```

---

## P9 · Pruebas automáticas, parte 3: servicios y componentes de Angular

**Meta:** probar la capa Angular donde hay lógica propia: servicios (con el backend simulado), `computed` de formularios
("Falta completar"), guards `canMatch` y componentes clave (mapa de butacas y el paso a paso de la compra de P2).

**Decidido (2026-12-27)**
- Con Vitest y jsdom, lo que tiene lógica propia y muchos casos: los guards (con las rutas de verdad), `mapa-butacas` y `mapa-en-vivo`.
  No se prueba pantalla por pantalla el panel del administrador: serían pruebas para retocar con cada cambio de diseño.
- Con Playwright, en `recorridos/`, cinco recorridos completos en Chrome; los tres de la compra, también en tamaño celular.
- Usan la API de verdad con una base aparte (`cine_recorridos`), que se borra y se crea en cada corrida con los datos de la demo. No tocan
  la base local ni la publicada, y no le piden nada a internet.
- La web corre en su versión de desarrollo: la publicada conecta el mapa en vivo con la API de producción.
- Sin reintentos: una prueba que falla cada tanto se corrige.
- Es un tercer trabajo del CI. Si falla, deja el informe con capturas al pie de la corrida, en "Artifacts".

**Cómo correrlos:** `npm run recorridos`, con la base levantada. Desde `recorridos/`, `npx playwright test --ui` muestra cada paso (hay que elegir
una prueba y tocar una acción) y `npx playwright test --headed` abre el navegador mientras corren.

**Prompt**
```
Sesión P9 — Pruebas automáticas, parte 3 (servicios y componentes de Angular).
Objetivo: probar servicios con el backend simulado, los guards por rol y componentes clave (mapa de butacas, paso a paso de la
compra, formularios con "Falta completar").
Quiero entender TestBed, cómo se simula una dependencia, cómo se prueban signals y cómo se renderiza un componente en jsdom.
Preguntame antes de diseñar: cómo simulamos el backend, qué componentes entran, si probamos guards, y si queremos pruebas de
punta a punta en el navegador (tecnología nueva, la apruebo yo). Mostrame el plan y esperá mi "dale".
```

---

## P10 · CI con GitHub Actions

**Meta:** que cada push y cada pull request corran el build y las pruebas del frontend y del backend, y que el README
muestre el badge del estado.

**Decidido (2026-12-26)**
- Corre en cada push a `main`, en cada pull request y a mano. Si corriera en el push de cualquier rama, con un pull request correría dos veces.
- Corre todo, también las pruebas de punta a punta, con un Postgres 17 como "service". No necesita ningún secreto.
- Dos trabajos separados que instalan distinto a propósito: la web desde `web/`, como Vercel, y la API desde la raíz, como Render. Así
  aparece acá, y no al publicar, una dependencia sin declarar (pasó en P5h).
- El CI no despliega: siguen publicando Render y Vercel. Render espera a que el CI pase.
- `main` no se puede borrar ni reescribir. No exige pull request: hay una sola persona en el proyecto.
- Node sale de `.node-version`, en un solo lugar.

**Qué tiene que quedar**
- `.github/workflows/ci.yml` comentado línea a línea, con la explicación de qué es un workflow, un job, un step y un runner.
- El badge en el README.

**Prompt**
```
Sesión P10 — CI con GitHub Actions.
Objetivo: un workflow que en cada push y pull request instale dependencias, compile y corra las pruebas del frontend y del
backend, con badge en el README.
Quiero entender cómo funciona un workflow (on, jobs, steps, runners, services, caché, secretos). Preguntame antes de diseñar:
cuándo corre, qué corre (¿incluye las pruebas de reglas de P8 con una base en el runner?), qué versión de Node, si despliega o
no, y qué reglas ponemos en la rama main. Dame opciones, mostrame el plan y esperá mi "dale". El build tiene que pasar sin
variables secretas.
```

---

## P11 · Escáner de QR con la cámara

**Meta:** que el empleado de entradas y el de candy validen leyendo el QR con la cámara del celular, en vez de tipear el
código (hoy usan `evaluar_codigo` / `validar_codigo` con el código escrito; después de P5, su equivalente en el backend).

**Decidido (2026-12-26)**
- Se lee con `jsQR`: una función que recibe una imagen y da el texto. `BarcodeDetector`, el del navegador, no anda en iPhone, Firefox ni
  Chrome de Windows. `barcode-detector` está más al día, pero usa WebAssembly y pide aflojar la política de seguridad de la web.
- Al leer, busca la compra y la muestra; se valida con un toque. Un código leído por error no queda usado.
- La cámara se prende con un botón y se apaga al leer, al cerrar o al salir de la pantalla. Escribir el código sigue estando.
- Un QR sin forma de código (`XXXX-XXXX`) se avisa sin consultar a la API.
- En la demo, "Mostrar su QR" da uno que sirve, para escanear la pantalla de la computadora con el celular.
- La cámara necesita https (o `localhost`) y que la cabecera `Permissions-Policy` de `web/vercel.json` la permita.

**Piezas:** `lector-qr` (cámara y búsqueda), `utilidades/leer-qr.ts` (del video al texto) y `validar-codigo` (la pantalla).

**Prompt**
```
Sesión P11 — Escáner de QR con la cámara.
Objetivo: que los empleados (entradas y candy) puedan leer el QR de la compra con la cámara y que se complete y valide el código
como hoy, conservando la opción de tipearlo.
Quiero entender cómo se accede a la cámara en el navegador (getUserMedia, permisos, HTTPS) y cómo se decodifica un QR.
Preguntame antes de diseñar: qué técnica usamos (BarcodeDetector nativo o una librería; si es librería nueva la apruebo yo),
el flujo en pantalla (escanear → confirmar → validar), qué hacemos sin permiso o sin cámara, y cómo probamos. Dame opciones con
pros y contras, mostrame el plan y esperá mi "dale". Respetar el estilo visual (.btn, .ticket, .chip) y la accesibilidad.
Al terminar: agregar una prueba automática de la lectura del código y decirme qué probar a mano en el celular.
```

---

## P12 · README de portfolio

**Meta:** que alguien que abre el repositorio entienda en 3 minutos qué es, cómo se ve, cómo está hecho y por qué se
tomaron las decisiones. Reemplaza el README provisorio de la raíz.

**Preguntas que hay que resolver antes de programar**
- Tono e idioma: español rioplatense, ¿o español neutro / inglés para que lo lea más gente?
- Qué se muestra: capturas, GIF de la compra completa, GIF del mapa de butacas en tiempo real con dos pestañas, GIF del escáner.
  (Los tengo que grabar yo; Claude indica qué grabar y dónde ponerlos, por ejemplo `docs-tp/img/` o `docs/img/`.)
- Diagrama de arquitectura (Mermaid dentro del README, se ve en GitHub; se puede reusar el de P4) y modelo de datos resumido.
- Demo pública: enlaces del frontend y del backend, botones de ingreso rápido (P6) y aviso de que los datos se
  restablecen solos (P7).
- Sección "Decisiones técnicas" corta (5 a 8 puntos) con enlace al README largo, incluida la migración de Supabase a
  NestJS (por qué y qué se aprendió), y sección "Siguientes pasos" (pago real, mails, límite de intentos en la búsqueda
  de entradas…).
- Badges: CI, licencia, tecnologías.
- Licencia del repositorio.

**Prompt**
```
Sesión P12 — README de portfolio.
Objetivo: reemplazar el README provisorio de la raíz por uno de presentación (qué es, capturas y GIFs, demo con usuarios de
ingreso rápido, stack, arquitectura con diagrama Mermaid, decisiones técnicas incluida la migración a NestJS, seguridad y
permisos, pruebas y CI con badge, cómo correrlo, siguientes pasos) y enlazar al alcance del TP en docs-tp/ sin editarlo.
Preguntame antes de diseñar: idioma y tono, qué capturas/GIFs grabo yo, qué decisiones técnicas destacamos y si agregamos
licencia. Mostrame un esquema del README y esperá mi "dale". Verificar que los enlaces funcionen. No inventar funciones que el
proyecto no tiene.
```

---

**Prompt de P5a (para el chat nuevo, después del bloque de contexto)**
```
Sesión P5a — NestJS · Base.
Leé docs/PLAN_BACKEND.md (sobre todo "Dónde vive el proyecto", bloques 1, 4 y 5, y la división del bloque 6).
Objetivo: dejar armado el esqueleto, sin funcionalidades todavía:
1. Mover Angular a web/ en un commit propio (te aviso cuándo commitear), con todo lo que hay que ajustar.
2. compartido/ con npm workspaces; api/ con NestJS; Postgres en Docker (docker compose).
3. TypeORM con la primera migración (todas las tablas, a partir del esquema real limpio de docs/backend/esquema_real.json),
   @nestjs/config, Swagger en /api/docs, formato de errores en castellano, log de actividad base y una ruta de salud.
4. Primera publicación de la API vacía en Render + Neon (la web publicada no cambia).
Explicame cada pieza de Nest que agregamos. Antes de empezar, mostrame el plan de esta parte y esperá mi "dale".
Criterios: ng build y ng test pasan en web/; la API compila y arranca; decime qué probar y cómo levantar todo en local.
```

## Ideas para después (fuera de alcance)

- Recuperar la contraseña por email y confirmar el email al registrarse. Necesita un servicio de envío de emails.
  Decidido en P4 (2026-12-21): no entra; recordarlo si el usuario pide mejoras.

## Registro de lo aprendido

(Completar al cerrar cada sesión: qué se hizo, qué decisiones se tomaron y qué aprendimos.)

- P0: 2026-10-08 — Se separó el alcance del TP en `docs-tp/` (README largo, requerimientos y .odt) y se dejó un README
  provisorio en la raíz.
- 2026-12-17 — Se sumaron a la hoja de ruta: bugs visuales y recorrida (P1), rehacer la compra (P2), plan e integración
  de NestJS (P4 y P5), usuarios demo (P6) y reseteo periódico (P7). Se renumeraron las sesiones por dependencias y cambió
  la regla de tecnologías: se pueden sumar integraciones, caso a caso, con ventajas y desventajas.
- P1: 2026-12-21 — Recorrida completa de todas las pantallas por rol (40 hallazgos en `RECORRIDA_P1.md`). Causas típicas: anchos
  fijos, tamaños en `em` que se multiplican, formularios largos en una columna, controles de una librería fuera del formulario.
- P2: 2026-12-21 — Se decidió no rehacer la compra en Supabase. Se diseñó con prototipos HTML usables: combos solo de comida,
  2x1 automático y "Usar mis puntos / Usar mi crédito" como interruptores. Aprendido: un prototipo navegable resuelve en
  minutos dudas que en papel no se ven (como los − / + que parecían agregar entradas).
- P3: 2026-12-21 — Vitest: describe / it / expect, reloj fijo con `vi.setSystemTime`, casos en tabla con `it.each`. Se comprobó
  que las pruebas fallan rompiendo reglas a propósito y que no dependen de la zona horaria.
- P4: 2026-12-21 — Plan completo de NestJS en 6 bloques. Aprendido: comparar el esquema real con los scripts; qué reemplaza a
  la RLS (guards + filtros por dueño); vencimiento "perezoso" para servidores que se duermen; por qué SSE alcanza para el mapa;
  riesgos de una demo pública (no permitir subir archivos, moderar textos con umbrales propios).
- P5a: 2026-12-22 — Angular pasó a `web/` (con `git mv`, en su propio commit); npm workspaces con `compartido/` (solo
  tipos, `import type`); Nest 12 en `api/` con Vitest y oxlint (Nest 12 ya no trae Jest ni ESLint); Postgres 17 en Docker;
  migración inicial escrita a mano con las 24 tablas y los cambios al esquema (`usuarios`, importes `numeric(12,2)`,
  checks de no negativos, `varchar(n)`, un solo vencimiento por reserva); `@nestjs/config` con validación, Swagger en
  `/api/docs`, filtro de errores `{ mensaje, campo? }` (también los de Postgres), `LogService` y `/api/salud`. Publicada en
  Render (Node 24, conexión directa a Neon, migraciones al arrancar porque el plan gratis no tiene comando previo).
  Aprendido: qué es un módulo, provider, controlador, pipe y filtro; las restricciones se probaron contra la base real;
  correr `npm ci` con los servidores abiertos rompe `node_modules` en Windows (archivos bloqueados); un prompt de
  configuración automática de un proveedor (Neon) puede instalar librerías, MCP y escribir secretos: se lee antes.
- P5b: 2026-12-23 — Cuentas de punta a punta: módulos `auth` y `usuarios`, tabla `sesiones`, guards globales, decoradores propios,
  límite de intentos, cuentas demo y de propietario; en Angular, sesión con `HttpClient` y tres interceptores. Aprendido: por qué
  dos tokens y qué detecta la rotación; 401 contra 403; Argon2 para contraseñas y SHA-256 para claves al azar; cerrar las rutas
  por defecto. Y una prueba que pasa no alcanza: la de "dos pestañas" seguía en verde sin el bloqueo, hubo que forzar el cruce.
  Un `.env` con dos `DATABASE_URL` usa la última: la API local estaba apuntando a Neon.
- P5c: 2026-12-26 — Catálogo de punta a punta: películas, salas, funciones, reglas de venta y galería; en Angular, los servicios
  pasaron a `HttpClient` y las pantallas quedaron iguales. Aprendido: una relación se lee en una sola consulta con JOIN y se
  declara de un solo lado si nadie la recorre al revés; una transacción deja todo o nada, pero no evita que dos admin elijan la
  misma sala: para eso se bloquean filas, siempre en el mismo orden; la base tiene la última palabra (restricción de
  exclusión). Cloudinary no participa de la transacción: se sube primero y se borra si la base falla. Y otra vez, las pruebas en
  verde no alcanzaron: el ranking daba 400 con parámetros (en una dirección todo es texto) y la pantalla lo tapaba; apareció
  recorriendo la app en el navegador.
- P5d: 2026-12-26 — Candy y beneficios: productos, categorías, combos solo de comida, cupones, canje de puntos y 2x1 por día (con
  su pantalla); el perfil muestra los historiales de puntos y crédito. Los cálculos de la compra ya están hechos y probados para
  P5e. Aprendido: una tabla intermedia con datos propios (la cantidad del combo) necesita su entidad; los cálculos de precio como
  funciones puras se prueban sin base ni servidor; `/yo` toma la cuenta del token, así no hay un id ajeno para pedir; mover con
  las flechas es un solo pedido con la lista completa, no uno por renglón. Un `null` suelto como respuesta llega vacío: por eso
  "mi cupón" viaja dentro de un objeto. En el navegador apareció un día cortado en celular que las pruebas no ven.
- P5e: 2026-12-26 — Compra nueva: Butacas → Candy → Pago → Entrada, con mapa en vivo, reserva que se puede retomar si vence, login
  en el medio y "Mis compras" y "Mi entrada" conectadas. Aprendido: si la cuenta puede cambiar entre que se ve y se paga, no alcanza
  con recalcular: hay que mostrarla y pedir que se confirme (la huella). Al mapa le sirven más los segundos que la hora. Un
  servicio puede vivir lo que vive una pantalla. Las variables en `em` se agrandan al anidarse; se vio recién en el navegador.
- P5f: 2026-12-26 — Validación con un código que sirve una vez en la puerta y otra en el candy, reseñas, alertas, reporte, gráficos y
  log, todo por la API. La web dejó las librerías de Supabase. Aprendido: para "un solo uso" alcanza un `UPDATE` con condición; contar
  butacas y sumar totales en el mismo `JOIN` cuenta la plata de más; y una prueba que le pregunta las rutas a Nest encuentra la que
  alguien se olvidó de proteger, cosa que una lista a mano no hace.
- P5g: 2026-12-26 — Demo pública: vuelve sola a su versión original y está cuidada (textos, emails, cantidad de pedidos, fotos). Aprendido:
  un servicio de IA se calibra con los textos propios (marcaba Terminator 2 como violenta) y no puede ser imprescindible: si no contesta,
  se sigue sin él. Un pipe global revisa sin que cada controlador se acuerde. Ocultar un dato en la pantalla no lo protege: lo tapa
  la API. Borrar un archivo no borra las copias que ya se repartieron; se vio recién probando contra Cloudinary de verdad.
- P10: 2026-12-26 — CI con GitHub Actions. Aprendido: una prueba en verde una vez no alcanza. Al repetirlas en Linux aparecieron dos que
  fallaban cada tanto: una miraba la base antes de que terminara de guardarse el dato (se corrige esperando la condición, no un tiempo
  fijo), y la otra buscaba "8888" en la respuesta y a veces lo encontraba, por azar, adentro de un id.
- P11: 2026-12-26 — Leer el QR con la cámara. Aprendido: la cámara es un recurso que hay que devolver; si el componente existe solo
  mientras se escanea, al destruirlo se apaga sola, aunque el permiso se conteste tarde. Leer un QR es sacarle fotos al video y buscar en
  los píxeles. Chrome acepta un archivo de video como cámara: así se probó sin celular, y se vio que la imagen quedaba fuera de la pantalla.
- P9: 2026-12-27 — Pruebas de la web y recorridos con Playwright. Aprendido: cada herramienta para lo suyo. Los casos chicos y numerosos
  van en jsdom, que es rápido; lo que cruza la web, la API y la base, en un navegador de verdad, con pocos recorridos. Playwright espera
  solo a que algo aparezca, así que no hacen falta pausas fijas. Y a una prueba también se la prueba: se rompe el código a propósito y
  tiene que fallar.
  Después aparecieron tres fallas que solo se veían al repetir: una cámara simulada demasiado quieta, todas las personas con la misma IP
  (la API las frenaba) y salas que se terminaban. Una prueba tiene que dejar las cosas como las encontró.
- P12: 2026-12-27 — README con GIFs, versión en inglés y licencia MIT. Aprendido: los GIFs se graban con un guion, así que si cambia una
  pantalla se rehacen con un comando. Sin licencia, un repositorio público se puede leer pero no reutilizar. Y el borde blanco del QR es
  parte del código: se llevó al ancho que pide el estándar.
