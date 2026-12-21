# Recorrida de pantallas · P1

Lista de verificación de la sesión P1 (ver `HOJA_DE_RUTA_PORTFOLIO.md`). Se revisa cada pantalla en **celular
(360 px)** y **escritorio (1366 y 1920 px)**, en Chrome con las herramientas de desarrollo (F12 → Ctrl+Shift+M).

**Alcance acordado:** en P1 se arregla solo lo visual (CSS y maquetado). Lo de la compra se anota para P2; lo que pida
rediseño o lógica se anota con la sesión a la que va.

**Qué mirar en cada pantalla**
- ¿Algo queda cortado o se sale del borde? ¿La página se desliza hacia el costado sin querer?
- ¿Textos que se pisan, que se cortan sin "…", o que quedan muy chicos?
- ¿Botones de al menos 44 px y fáciles de tocar? ¿El foco del teclado se ve?
- Estados: cargando, sin datos (listas vacías), error, y mensajes de "Falta completar".
- Menú de navegación (abierto y cerrado en el celular).

Marcar `[x]` cuando la pantalla está revisada en los dos anchos. Lo que se encuentre va a la tabla de hallazgos.

---

## 1. Visitante (sin sesión)

- [x] `/home` · Cartelera: "Las más vendidas", listado de películas, "Próximamente"
- [x] `/peliculas/:id` · Detalle: datos, botón de alerta, funciones por día, reseñas
- [x] `/funcion/:id/butacas` · Mapa de butacas (bug conocido), candy y combos, resumen "Tu compra"
- [x] `/funcion/:id/butacas` · Pago simulado, cuenta regresiva y entrada confirmada con QR
- [x] `/mi-entrada` · Recuperar entrada con código y email (encontrada y no encontrada)
- [x] `/login` · Con errores y "Falta completar"
- [x] `/register` · Con errores y "Falta completar"
- [x] `/no-autorizado`
- [x] URL inventada (tiene que volver a `/home`)
- [x] Aviso de conexión (DevTools → Network → Offline) y aviso de versión nueva (si se puede provocar)

## 2. Cliente

- [x] `/home` y `/peliculas/:id` con sesión (¿cambia algo?)
- [x] Compra completa: butacas, combos, candy, canje con puntos, cupón, pago y QR
- [x] `/perfil` · Pestaña compras (tarjeta de compra, cancelación, descarga del PDF)
- [x] `/perfil` · Pestaña películas (reseñas, filtros todas / con / sin reseña)
- [x] `/perfil` · Pestaña resumen (historial de puntos y de crédito, mis datos)
- [x] `/perfil` · Pestaña notificaciones
- [x] `/logout`

## 3. Empleado de entradas

- [x] `/entradas` · Código válido, inválido y ya usado

## 4. Empleado de candy

- [x] `/candy` · Código válido, inválido y ya entregado

## 5. Admin

- [x] `/admin/homeadmin` · Menú agrupado
- [x] `/admin/funciones` · Lista
- [x] `/admin/funciones/crear` · Crear y modificar (selector de hora, opciones, select de Material)
- [x] `/admin/funciones/:id/butacas` · Butacas de una función (mapa + detalle)
- [x] `/admin/peliculas` · Lista
- [x] `/admin/peliculas/crear` · Crear y modificar (subida de imagen)
- [x] `/admin/salas` · Lista
- [x] `/admin/salas/crear` · Crear y modificar
- [x] `/admin/productos` · Lista
- [x] `/admin/productos/crear` · Crear y modificar
- [x] `/admin/productos/categorias`
- [x] `/admin/combos` · Lista
- [x] `/admin/combos/crear` · Crear y modificar
- [x] `/admin/cupones`
- [x] `/admin/puntos`
- [x] `/admin/reportes` · Con exportación a PDF y Excel
- [x] `/admin/graficos`
- [x] `/admin/log`
- [x] `/admin/empleados`
- [x] `/admin/configuracion` · Opciones
- [x] `/entradas` y `/candy` entrando como admin

---

## Hallazgos

| # | Pantalla | Ancho | Qué pasa | Causa | Va a | Estado |
|---|----------|-------|----------|-------|------|--------|
| 1 | `/funcion/:id/butacas` (y `/admin/funciones/:id/butacas`) | Escritorio y celular | No se ven las letras de las filas del lado derecho | El salón mide ~860 px fijos y la columna del mapa es más angosta; lo que sobra queda escondido en el desplazamiento horizontal | P1 | ✔ Probado por el usuario. Arreglo: `.pagina--ancha` (máx. 1320 px) en las dos pantallas y el panel pasa abajo del mapa por debajo de 1250 px (antes 900) |
| 2 | `/funcion/:id/butacas` (y admin) | Celular | La sala se desliza hacia el costado y la letra derecha no se ve de entrada (comportamiento esperado, revisar si molesta) | Sala de ~730 px en una pantalla de 360 | P1 (a revisar en la recorrida) | Queda así (decisión del usuario, 2026-12-21). Opciones evaluadas en `docs/maquetas/cierre-p1` |
| 3 | General | — | Avisos de `ng build`: el paquete inicial pesa 593 kB (presupuesto 500 kB) y `perfil.css` 4,12 kB (presupuesto 4 kB) | Ya estaban antes de P1 | A decidir | Queda así por ahora (2026-12-21): se revisa en P5, al sacar Supabase, que es buena parte del paquete inicial (hoy 515 kB; `perfil.css` 4,31 kB y `funciones-pelicula.css` 4,09 kB) |
| 4 | Barra de navegación (todas las pantallas) | Celular | Se ve desprolija: los enlaces bajan a otra línea | No hay menú para celular; `.navbar` y `.navbar__menu` solo hacen `flex-wrap` | P1 | Compilado, sin probar. Arreglo: menú hamburguesa por debajo de 600 px (signal `abierto`, `aria-expanded`, se cierra al navegar, al tocar un enlace y con Escape; empuja el contenido; el logo se achica para que ☰ quede siempre a la derecha) ✔ Probado por el usuario |
| 5 | Tarjetas de película y de compra | Todos | Los títulos muy largos estiran la tarjeta | El título no tenía límite de renglones | P1 | Compilado, sin probar. Arreglo: `-webkit-line-clamp: 2` en `.pelicula__nombre` y `.compra__titulo`, con `title` para ver el nombre completo (se descartó un pipe: el CSS corta según el ancho real y no necesita nada extra de accesibilidad) |
| 6 | `/home` · Las más vendidas | Escritorio | El botón del centro es más ancho y más bajo que los de los costados | El texto del botón mide ~22 px (ver #8): no entra en 1 renglón en las tarjetas de 200 px y sí en la de 250 px | P1 | ✔ Probado por el usuario. Arreglo: variable `--ancho-boton` que define el podio (200 px; en celular `50cqi - 6px` con `container-type`) y que la tarjeta usa como ancho del botón |
| 7 | `/home` · Próximamente | Escritorio | Tarjetas altas, no ocupan todo el ancho, botones a distinta altura, cartel de estreno muy grande y póster más chico que en la cartelera | Grilla `auto-fill` de la cartelera (columnas vacías), talón sin empujar al pie, tamaños en `em` y relleno interno | P1 | ✔ Probado por el usuario. Arreglo: tarjetas horizontales propias (póster de 110 px, "Estreno 29 DIC" como texto, botones al pie) en grilla `auto-fit`; póster con `align-self: center` (130 px) para que no se estire; pipe nuevo `estreno`; se sacó de `item-pelicula` el input `proxima` y el cartel de estreno |
| 8 | General | — | Los tamaños de letra (`--font-*`) están en `em`: se calculan sobre el padre, así que con `body` en 16 px, `--font-xsmall` (1.4em) da ~22 px y no 14 px | Decisión de diseño del TP | A decidir (no tocar sin revisar todas las pantallas) | Queda así (decisión del usuario, 2026-12-21). En CSS nuevo, tamaños en `rem` |
| 9 | `/funcion/:id/butacas` · Combos | Escritorio | Las tarjetas de combo son muy altas y la relación imagen / texto no deja entender a simple vista qué trae cada combo | Diseño de la tarjeta de combo | **P2** (rediseño, junto con el flujo) | Anotado |
| 10 | `/funcion/:id/butacas` · Candy y "Tu compra" | Celular | Elegir candy es tosco y "Tu compra" queda abajo de todo, lejos de lo que se está eligiendo | El panel lateral pasa debajo del mapa y del candy en pantallas angostas | **P2** (rediseño, junto con el flujo) | Anotado |
| 11 | `/register` (y todo lugar con `app-selector-fecha`) | Celular | En la fecha de nacimiento no entran "Día" ni el año dentro de sus selects | Tres columnas fijas (1fr 2fr 1.3fr) y cada select gasta ~52 px en relleno y flecha | P1 | ✔ Probado por el usuario. Arreglo: `container-type` en el selector y, si mide menos de 460 px, día y mes arriba y año abajo a todo el ancho |
| 12 | `/register` y `/perfil` (Mis datos) | — | Pedía tipo de sangre, color de ojos y días de vacaciones (restos de la consigna del TP) | — | P1 (pedido del usuario) | ✔ Probado por el usuario. Se sacaron del formulario, del modelo y de "Mis datos". Las columnas siguen en `profiles` (aceptan null, ninguna función SQL ni política las usa); se borran en P4/P5 |
| 13 | `/login`, `/register`, admin: película, sala, combo, log y reportes | — | Los `<label>` no estaban asociados a su campo: el lector de pantalla no decía qué campo era y tocar la etiqueta no lo enfocaba | Plantilla del TP: `<label>` al lado del campo, sin `for` | P1 (accesibilidad) | ✔ Probado por el usuario. Arreglo: `for` + `id` con prefijo del formulario (`login-email`, `pelicula-nombre`…) en 21 campos; en el selector de fecha, géneros y productos del combo, `role="group"` + `aria-labelledby` |
| 14 | `/login` | — | Pedido: accesos rápidos para probar con cada rol | — | P1 (versión rápida) / **P6** (versión pública) | ✔ Probado por el usuario. Botones solo con `ng serve`; cuentas `rapido-*@example.com` / `Prueba1234` en el script de datos de prueba |
| 15 | `/perfil` · cabecera con saldos | Celular | Los 500 puntos quedan corridos hacia arriba y el crédito se parte en 3 renglones ("$", "5.000", "Crédito") | El valor "$ 5.000" (con espacio) se partía en una caja angosta; la caja de puntos quedaba más baja | P1 | ✔ Probado por el usuario. Arreglo: `white-space: nowrap` en el valor y, por debajo de 480 px, cada saldo es un renglón a todo el ancho (nombre a la izquierda, valor a la derecha) |
| 16 | `/home` · Las más vendidas (podio) | Celular | La 1.ª queda sola arriba y la 2.ª y 3.ª abajo con alturas desparejas | En celular el podio sigue alineando por abajo (`align-items: flex-end`, el "escalón" de escritorio) y cada tarjeta mide distinto según su título | P1 | Reemplazado por el carrusel (#17) |
| 17 | `/home` · Las más vendidas | Todos | Pedido: en vez del podio de 3, un carrusel que siga el diseño | — | P1 (pedido del usuario) | ✔ Probado por el usuario. Componente nuevo `cliente/mas-vendidas`: un cartel a la vez (póster + puesto, título, chips, ★, sinopsis, Ver funciones), flechas, foquitos de marquesina, avance cada 6 s con pausa (botón, mouse/foco adentro, "reducir movimiento"), deslizar con el dedo, patrón Carousel de WAI-ARIA. Se sacó el podio, `--ancho-boton` y el input `posicion` de `item-pelicula` |
| 18 | `/admin/funciones` · Listado | Todos | No se entendía dónde hacer clic, alturas desparejas, sin buscador, textos incómodos (cantidad, formato, próxima) | La tarjeta era un botón sin apariencia de botón y nada se alineaba al pie | P1 (rediseño pedido) | ✔ Aprobado por el usuario. Buscador + "Incluir pasadas" (viaja en la URL), tarjeta con póster, título y botón "Ver funciones"; el detalle pasó a su propia URL `/admin/funciones/pelicula/:id` (componente `funciones-pelicula`) |
| 19 | `/admin/funciones/pelicula/:id` · Días y horarios | Todos | Los horarios no se veían bien; pedido: filtrar por rango de fechas y de horario | — | P1 (rediseño pedido, opción A de `docs/maquetas/funciones-detalle`) | ✔ Aprobado por el usuario. Un día a la vez, hora en bloque bordó, filtros nativos de fecha (por defecto: hoy → última función) y horario (combinables, cruza medianoche), "Restablecer"; el día elegido queda en la URL. "Incluir pasadas" se reemplazó acá por el rango de fechas |
| 20 | `/admin/funciones/crear` · Crear y modificar | Todos | Tosca de usar: un solo horario por vez, fechas indirectas (días + semanas), el ✓ de Material pisa los textos, resumen gigante, no avisa al salir si solo se cambiaron controles de Material, hora en "p. m.", sin Volver | Formulario armado con controles de Material fuera del form de señales; `em` anidados (#8) | P1 (rediseño pedido, opción A de `docs/maquetas/funciones-crear`) | Hecho; probado por Claude en el navegador sin guardar (1366 y 360 px). Script `020` ejecutado por el usuario (verificado: existe y rechaza sin sesión). ✔ Creación y modificación reales probadas por el usuario. Formulario nuevo con calendario (`compartido/calendario-dias`), varios horarios y resumen; se sacó Angular Material (paquete inicial: 594 → 513 kB). Además: botón "+ Crear funciones" en la pantalla de la película, con la película preelegida (`?pelicula=`) |
| 21 | `/admin/peliculas` · Lista | Celular | La página se desliza hacia el costado: mide 372 px en una pantalla de 360 | `repeat(2, 1fr)` no se achica por debajo del botón "Modificar" | P1 | Hecho (`minmax(0, 1fr)`, también en la cartelera del cliente). ✔ Aprobado por el usuario |
| 22 | `/admin/peliculas` · Lista | Todos | No se distingue qué película está activa, inactiva, sin estrenar o destacada; los filtros son los del cliente | Reusa el listado del cliente tal cual | P1 | Hecho; probado por Claude sin guardar, ✔ aprobado por el usuario. Listado propio del admin con estado (`utilidades/estado-pelicula.ts`), estreno y filtros por nombre, estado y género. El listado y la tarjeta del cliente ya no tienen `esAdmin` |
| 23 | `/admin/peliculas/crear` · Crear y modificar | Todos | Una sola columna muy larga (~1900 px); se puede guardar sin imagen; cambiar géneros no avisa al salir; preventa confusa (dos ceros); sin Volver | Formulario del TP | P1 | Hecho; probado por Claude con los guardados interceptados, ✔ aprobado por el usuario. Bloques + vista previa (`estilosAdmin/form-admin.css`, compartido con Funciones), imagen obligatoria, preventa con casilla, aviso al salir por cualquier cambio |
| 24 | `/admin/salas` · Lista | Todos | Tres botones apilados del mismo peso en cada tarjeta (Eliminar igual que Modificar), alturas desparejas, "Sala 1 / Sala 1" repetido; no se ve si la sala tiene funciones por venir y desactivarla no avisa que esas funciones siguen en pie | Tarjeta del TP | P1 | Hecho; probado por Claude con los guardados interceptados, ✔ aprobado por el usuario. Número en grande, funciones por venir, acciones secundarias como texto, confirmación al desactivar con funciones y Eliminar solo si nunca tuvo |
| 25 | `/admin/salas/crear` · Crear y modificar | Todos | Estilo viejo, sin Volver, número en "0"; el formato bloqueado (sala con funciones) se avisa recién al guardar | Formulario del TP | P1 | Hecho; probado por Claude con los guardados interceptados, ✔ aprobado por el usuario. Estilo compartido, propone el primer número libre, avisa si está repetido y bloquea el formato con el motivo |
| 26 | `/admin/homeadmin` | Celular | 12 mosaicos uno por renglón (~1800 px de alto); en escritorio, mosaicos de distinto ancho según el grupo. Funciona bien, es solo largo | Una columna en celular | P1 | Hecho; probado por Claude con los guardados interceptados, ✔ aprobado por el usuario. De a dos por renglón en celular (1829 → 1169 px) |
| 27 | `/admin/productos` y `/admin/combos` · Listas | Todos | Tres botones apilados del mismo peso, tarjetas altas y desparejas (en celular la lista de productos mide ~5300 px), imagen recortada, chips partidos. Desactivar o eliminar no avisa si el producto está en un combo (el combo deja de verse) | Tarjeta del TP, `em` anidados | P1 | Hecho; probado por Claude con los guardados interceptados, ✔ aprobado por el usuario. Listas en renglones (`estilosAdmin/lista-admin.css`), flechas ↑ ↓ para el orden, aviso al desactivar un producto que está en un combo, Eliminar oculto cuando la base no lo permite, ahorro estimado en combos |
| 28 | `/admin/productos/categorias` | Todos | "Eliminar" cae a otro renglón; el formulario para modificar está abajo de la lista (al tocar Modificar no se nota que se cargó); el orden se maneja con números | Diseño del TP | P1 | Hecho; probado por Claude con los guardados interceptados, ✔ aprobado por el usuario. Se modifica en el mismo renglón, flechas de orden, cantidad de productos y aviso al desactivar |
| 29 | Formularios de producto y combo | Todos | Columna larga (~1400 y ~2100 px), "(opcional)" más grande que la etiqueta, en combos cada producto ocupa 3 renglones, sin Volver | Formularios del TP, `em` anidados (#8) | P1 | Hecho; probado por Claude con los guardados interceptados, ✔ aprobado por el usuario. Estilo de Películas con vista previa; en combos, un renglón por producto con − / + y la cuenta al costado. `generico/selector-imagen` compartido con Películas; el orden ya no se carga a mano (`utilidades/ordenar.ts`) |
| 30 | Datos | — | "Combo Clásico" cuesta $ 200 e incluye productos por $ 10.000; hay una función por venir a $ 100 que baja el precio de referencia de las entradas en el formulario de combos | Datos de prueba viejos | Usuario | Queda así: son datos de prueba (decisión del usuario, 2026-12-21) |
| 31 | `/admin/cupones` | Todos | Al tocar Modificar el formulario se carga abajo sin que se note; no se puede eliminar un cupón; los cambios del de primera compra no avisan al salir; "(opcional)" gigante | Diseño del TP, `em` anidados (#8) | P1 | Hecho; probado por Claude con los guardados interceptados, ✔ aprobado por el usuario. Una sola lista, alta y modificación en el renglón, Eliminar con confirmación, aviso si dos cupones se superponen; además se corrigió el orden (el de primera compra va primero) |
| 32 | `/admin/puntos` | Todos | Dice que los productos "se agregan cuando esté el candy bar", pero ya existen y sus puntos se cargan en cada producto; textos largos para un solo dato editable; no avisa al salir sin guardar | Quedó de antes del candy | P1 | Hecho; probado por Claude con los guardados interceptados, ✔ aprobado por el usuario. Todo lo canjeable (entrada y productos) con su equivalencia en pesos, solo informativa; aviso al salir (`canDeactivate` en la ruta) |
| 33 | `/admin/reportes` · Período | Todos | **Las listas de fecha se pisan y no se leen el día ni el mes** | Regresión del arreglo #11: con `container-type`, el selector de fecha no tiene ancho propio y acá su columna no se lo daba | P1 | Hecho; probado por Claude, ✔ aprobado por el usuario. Fechas nativas con atajos; se actualiza al cambiar la fecha |
| 34 | `/admin/reportes` · Tabla | Todos | 12 columnas (~1780 px): el Neto, lo más importante, queda fuera de la vista incluso en escritorio | Todas las columnas en pantalla | P1 | Hecho; probado por Claude, ✔ aprobado por el usuario. 5 columnas (4 en celular) y "Ver todas las columnas"; PDF y Excel siguen completos |
| 35 | `/admin/graficos` | Todos | Abre en la semana actual, que suele estar vacía; textos largos; cada gráfico repite sus datos en una tabla; navegación desordenada en celular | Diseño del TP | P1 | Hecho; probado por Claude, ✔ aprobado por el usuario con datos reales y simulados. Abre en el mes; gráficos nuevos: ventas contra el período anterior, entradas y candy, y ocupación por día y horario. Componente único `compartido/grafico`. Script `021` ejecutado y verificado con datos reales |
| 36 | `/admin/log` | Todos | Renglones muy altos (~9400 px en celular para 50 movimientos), fecha repetida en cada uno, detalle con textos internos ("rango_edad") | Diseño del TP | P1 | Hecho; probado por Claude, ✔ aprobado por el usuario. Agrupado por día, filtros sin botón Buscar, detalle en castellano |
| 37 | `/admin/cupones` | Todos | Acepta edades imposibles (ej.: 4234234) | Solo se controlaba que fuera un entero | P1 | Hecho; probado por Claude, ✔ aprobado por el usuario. Entre 0 y 120 |
| 38 | `/admin/empleados` | Todos | Los emails largos quedan tapados por la etiqueta del rol (escritorio) o se cortan (celular); para cambiar un rol hay que volver a buscar la cuenta; "Quitar rol" aparece en la propia cuenta aunque no se puede; un `_` en el email buscado funciona como comodín | Diseño del TP; `ilike` sin escapar | P1 | Hecho; probado por Claude, ✔ aprobado por el usuario con los guardados interceptados. Rol en un desplegable por renglón con confirmación; la cuenta propia no se toca. La búsqueda ya no toma `_` ni `%` como comodines |
| 39 | `/admin/configuracion` | Todos | Nombres en una columna angosta (~2475 px de alto para 5 valores), descripción que repite el nombre, un Guardar por valor, sin máximo (acepta 9999 minutos de reserva) y sin aviso al salir | El campo ocupa todo el ancho (`width: 100%` global) | P1 | Hecho; probado por Claude, ✔ aprobado por el usuario con los guardados interceptados. Un solo Guardar, topes, aviso al salir (`canDeactivate`); el título pasa a "Opciones" |
| 40 | `/entradas` y `/candy` | Todos | El aviso del lector de QR dice dos veces lo mismo y ocupa más que el formulario | Diseño del TP | P1 | Hecho; probado por Claude, ✔ aprobado por el usuario. Aviso en una línea y enlaces en el menú del admin (grupo "En el cine"), que antes no existían |

**Datos de prueba:** `docs/datos-prueba/p1_cargar_datos_prueba.sql` (podio, próximamente, nombres largos) y
`p1_borrar_datos_prueba.sql` para sacarlos.

**Notas de `/home` (visitante):** filtros, grilla, sin desplazamiento lateral y escritorio (podio, filtros en una fila,
"sin coincidencias" y Limpiar) ✔. Podio y "Próximamente" ✔ con los datos de prueba.

**Notas de `/funcion/:id/butacas`:** cabecera, avisos, mapa, "Tu compra", "Falta completar", pago y entrada con QR ✔ en escritorio y celular. Pendiente para P2: combos (#9) y candy + resumen en celular (#10).

**Notas de `/peliculas/:id`:** ficha, chips, aviso de edad, funciones, película próxima y reseñas (con 15, 2 y 1 reseñas de prueba) ✔ sin cambios.
