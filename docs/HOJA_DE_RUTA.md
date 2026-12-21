# Hoja de ruta — qué tenemos y qué falta

TP 1 · Programación IV (UTN FRA, 2026 C2) · Sistema de venta de entradas para un cine

**Última actualización:** después de las sesiones **S1 a S14**. Lo que se hizo en cada una:

- **S1 a S3:** Mis compras y Mi entrada, cancelación con crédito, top 3 más vendidas, configuración del admin, función
  cancelada con compensación y preventa (con el ajuste de la migración 009: funciones solo desde el estreno y preventa
  marcada por función).
- **S4 a S6 (candy):** catálogo de productos y categorías (010), candy dentro de la compra, canje por puntos y entrega
  (011 y 012) y combos (013).
- **S7 y S8:** reseñas con "Mis películas" (014) y "Próximamente" con alertas de estreno y filtros del buscador (015).
- **S9 a S11 (admin):** reporte de facturación con exportación a PDF y Excel (016), gráficos con Chart.js (017) y log de
  actividad (018).
- **S12 y S13:** pasada de estilo y accesibilidad y revisión de la PWA (íconos propios, avisos de versión nueva y de sin
  conexión).
- **Ajustes posteriores:** tarjetas de función del detalle, podio de las más vendidas, "Próximamente" con talón, menú del
  admin con sus secciones principales y un Home por temas, y se quitó un `RouterLink` sin usar.

- **S14 (cierre):** `REQUERIMIENTOS.md` separado del README, README con "cómo correr", base de datos y despliegue, script
  `000_tablas_base.sql` (las tablas que los scripts suponían creadas a mano) y guion de defensa.

**Pendiente:** nada de la hoja de ruta. El despliegue está publicado y verificado, y la S15 (RLS) está hecha y probada.

Este documento sirve para **ir armando el trabajo por sesiones**, cada una en un chat nuevo:

1. Muestra en **diagramas** lo que ya está hecho y lo que falta.
2. Lista **todo lo pendiente** con su esfuerzo, dependencias y las preguntas que conviene resolver.
3. Propone un **orden en sesiones** y trae un **prompt listo para pegar** por cada una.

> **Dónde está cada cosa.** Los requerimientos y el estado de cada punto viven en `REQUERIMIENTOS.md`, y la arquitectura,
> las decisiones técnicas, cómo correr y desplegar el proyecto en `README.md` (los dos en la raíz). En `docs/` quedan esta
> hoja de ruta y `GUION_DEFENSA.md`. Los scripts SQL están en `supabase/` (se suben al repositorio; `docs/` no).
>
> **Cómo usarlo en un chat nuevo.** Las reglas de trabajo (preguntar antes de diseñar, mostrar el plan, no agregar
> librerías sin avisar, código explicable) están guardadas en la memoria del proyecto, así que el chat nuevo las
> conoce. Igual, cada prompt las resume en una línea. Pegá el prompt de la sesión que toque (sección 6) y nada más.
>
> **Cuando termines una sesión,** actualizá los estados de este archivo (diagramas y tablas) y del `README.md`,
> así el próximo chat parte de información correcta.

**Leyenda de los diagramas:** verde = hecho · amarillo = parcial · rojo = pendiente.

---

## 1. Diagramas

### 1.1 Arquitectura

```mermaid
flowchart LR
  subgraph NG["Angular 22 (SPA + PWA)"]
    C["Componentes"] --> S["Servicios"]
    S --> SB["SupabaseService (único cliente)"]
    G["Guards canMatch / canDeactivate"] -.-> A["Auth: sesión y rol en signals"]
    P["Pipes propios + filtrar"] -.-> C
  end
  SB -->|HTTPS| DB[("PostgreSQL + funciones SQL")]
  SB --> AU["Supabase Auth"]
  SB --> ST["Storage: pósters"]
  SB -.->|WebSocket| RT["Realtime: compra_butacas"]
```

### 1.2 Recorrido del cliente

```mermaid
flowchart TD
  H["Cartelera y buscador"]:::hecho --> D["Detalle de película y funciones"]:::hecho
  D --> M["Mapa de butacas en tiempo real"]:::hecho
  M --> R["Reserva de 5 minutos"]:::hecho
  R --> P["Pago simulado"]:::hecho
  P --> K["Confirmación: QR + PDF + código"]:::hecho
  K --> PERF["Mi perfil: puntos, crédito y notificaciones"]:::hecho

  H --> TOP["Top 3 más vendidas"]:::hecho
  R --> CRED["Usar crédito como medio de pago"]:::hecho
  PERF --> MC["Mis compras / Mi entrada"]:::hecho
  MC --> CAN["Cancelar con crédito"]:::hecho

  H --> PROX["Próximamente y alertas"]:::hecho
  D --> RES["Reseñas y promedio"]:::hecho
  M --> CANDY["Candy en la compra"]:::hecho
  CANDY --> COMBO["Combos"]:::hecho
  PERF --> MP["Mis películas"]:::hecho

  classDef hecho fill:#EAF3E6,stroke:#6FA267,color:#2A1B15
  classDef parcial fill:#FFF1D6,stroke:#E0A526,color:#2A1B15
  classDef pend fill:#FBE3DF,stroke:#C8362B,color:#2A1B15
```

### 1.3 Pantallas por rol

```mermaid
flowchart LR
  subgraph PUB["Visitante y cliente"]
    a1["Cartelera y top 3"]:::hecho
    a2["Detalle de película"]:::hecho
    a3["Butacas, reserva y pago"]:::hecho
    a4["Mi perfil y Mis compras"]:::hecho
    a5["Login y registro"]:::hecho
    a6["Sin permiso"]:::hecho
    a7["Mi entrada (anónimo)"]:::hecho
    a8["Próximamente"]:::hecho
    a9["Mis películas"]:::hecho
    a10["Candy (en la compra)"]:::hecho
  end
  subgraph EMP["Empleados"]
    e1["Validar entradas"]:::hecho
    e2["Entrega de candy"]:::hecho
  end
  subgraph ADM["Administrador"]
    m1["Películas"]:::hecho
    m2["Salas"]:::hecho
    m3["Funciones y butacas"]:::hecho
    m4["Empleados"]:::hecho
    m5["Cupones"]:::hecho
    m6["Puntos"]:::hecho
    m9["Configuración"]:::hecho
    m7["Productos y categorías"]:::hecho
    m8["Combos"]:::hecho
    m10["Reportes y exportación"]:::hecho
    m11["Gráficos"]:::hecho
    m12["Log de actividad"]:::hecho
  end

  classDef hecho fill:#EAF3E6,stroke:#6FA267,color:#2A1B15
  classDef parcial fill:#FFF1D6,stroke:#E0A526,color:#2A1B15
  classDef pend fill:#FBE3DF,stroke:#C8362B,color:#2A1B15
```

### 1.4 Modelo de datos actual

```mermaid
erDiagram
  PELICULAS ||--o{ FUNCIONES : "se proyecta en"
  SALAS ||--o{ FUNCIONES : "aloja"
  PELICULAS }o--o{ GENEROS : "tiene (pelicula_generos)"
  FUNCIONES ||--o{ COMPRAS : "recibe"
  COMPRAS ||--o{ COMPRA_BUTACAS : "incluye"
  BUTACAS ||--o{ COMPRA_BUTACAS : "se reserva en"
  PROFILES ||--o{ COMPRAS : "realiza (opcional)"
  PROFILES ||--o{ PUNTOS_MOVIMIENTOS : "acumula"
  PROFILES ||--o{ CREDITO_MOVIMIENTOS : "acumula"
  PROFILES ||--o{ NOTIFICACIONES : "recibe"
  CATEGORIAS_PRODUCTO ||--o{ PRODUCTOS : "agrupa"
  PRODUCTOS ||--o{ COMPRA_ITEMS : "se compra como"
  COMPRAS ||--o{ COMPRA_ITEMS : "incluye"
  CUPONES ||--o{ COMPRAS : "se aplica en"
  COMPRAS ||--o{ CREDITO_MOVIMIENTOS : "origina"

  SALAS {
    uuid id
    int numero
    text formato
    boolean activa
  }
  PELICULAS {
    uuid id
    date fecha_estreno
    numeric precio_preventa
    int dias_preventa
  }
  FUNCIONES {
    uuid id
    timestamptz inicio
    timestamptz fin_bloqueo
    text idioma
    numeric precio_base
    boolean con_preventa
    uuid serie_id
    boolean activa
  }
  BUTACAS {
    text codigo
    text tipo
  }
  COMPRAS {
    uuid id
    text codigo
    text estado
    timestamptz expira_at
    numeric subtotal
    numeric descuento
    numeric total
    int puntos_usados
    numeric credito_usado
    timestamptz cancelada_at
    text cancelada_motivo
    timestamptz entrada_validada_at
    boolean tiene_candy
    numeric candy_subtotal
    numeric candy_descuento
    timestamptz candy_entregado_at
  }
  COMPRA_BUTACAS {
    uuid id
    numeric precio
    boolean con_puntos
    text estado
  }
  CUPONES {
    uuid id
    text tipo
    numeric porcentaje
    int edad_min
    int edad_max
    boolean activo
  }
  RECOMPENSAS {
    uuid id
    text tipo
    int costo_puntos
  }
  CREDITO_MOVIMIENTOS {
    uuid id
    numeric monto
    text descripcion
  }
  CONFIGURACION {
    text clave
    numeric valor
  }
  CATEGORIAS_PRODUCTO {
    uuid id
    text nombre
    int orden
    boolean activa
  }
  PRODUCTOS {
    uuid id
    text nombre
    numeric precio
    text imagen_url
    int orden
    boolean activo
    int costo_puntos
  }
  COMPRA_ITEMS {
    uuid id
    text nombre
    int cantidad
    numeric precio_unitario
    int puntos_unitarios
  }
```

### 1.5 Tablas nuevas previstas (productos, categorías y compra_items ya existen: ver 1.4)

```mermaid
erDiagram
  COMBOS ||--o{ COMBO_ITEMS : "se compone de"
  PRODUCTOS ||--o{ COMBO_ITEMS : "integra"
  PELICULAS ||--o{ RESENIAS : "recibe"
  PROFILES ||--o{ RESENIAS : "escribe"
  PELICULAS ||--o{ ALERTAS_ESTRENO : "genera"
  PROFILES ||--o{ ALERTAS_ESTRENO : "activa"
  PROFILES ||--o{ LOG_ACTIVIDAD : "realiza"

  COMBOS {
    uuid id
    text nombre
    numeric precio_fijo
    boolean destacado
  }
  RESENIAS {
    uuid id
    int estrellas
    text comentario
  }
  ALERTAS_ESTRENO {
    uuid id
    boolean avisada
  }
  LOG_ACTIVIDAD {
    uuid id
    text accion
    text entidad
    jsonb detalle
    timestamptz created_at
  }
```

### 1.6 Dependencias entre lo pendiente

```mermaid
flowchart LR
  B1["B1 Productos y categorías ✔"] --> B2["B2 Candy en la compra ✔"]
  B2 --> B3["B3 Combos ✔"]
  B2 --> B4["B4 Canje por productos ✔"]
  B2 --> B5["B5 Entrega de candy ✔"]
  C1["C1 Reseñas ✔"] --> C4["C4 Mis películas ✔"]
  C3["C3 Próximamente y alertas ✔"]
  D1["D1 Reporte de facturación ✔"] --> D2["D2 Exportar PDF y Excel ✔"]
  D1 --> D3["D3 Gráficos ✔"]
  B2 --> D3
  F6["F6 Accesibilidad ✔"] --> F1["F1 PWA: verificar"]
  F7["F7 Estilos pendientes ✔"] --> F1
  F1 --> F2["F2 Despliegue: verificar"]
  F2 --> F5["F5 Defensa ✔"]
  D4["D4 Log de actividad ✔"] -.->|conviene hacerlo al final| F2
```

---

## 2. Inventario de lo que ya existe (dónde encontrarlo)

| Área | Qué hay | Dónde |
|------|---------|-------|
| **Autenticación y roles** | Registro (desde 10 años), login con aviso de error, logout, sesión y rol en signals, guards `canMatch`, página "sin permiso", `canDeactivate` en los formularios y en la compra | `services/auth.ts`, `guards/`, `compartido/login`, `register`, `logout`, `no-autorizado` |
| **Navegación** | Nav por rol (público, cliente, admin, empleados); el del admin solo tiene las secciones principales y su Home las muestra todas, agrupadas por tema | `services/nav-service.ts`, `compartido/nav`, `admin/menu-admin` |
| **Películas** | Alta y modificación con géneros, preventa e imagen (Storage), listado con buscador por nombre y género, detalle con funciones | `admin/peliculas`, `compartido/listado-peliculas`, `cliente/detalle-pelicula` |
| **Más vendidas** | Top 3 de los últimos 30 días arriba del listado | `cliente/home-cliente`, SQL 007 (`peliculas_mas_vendidas`) |
| **Salas** | Alta, modificación, activar y eliminar; formato 2D–5D; distribución fija de 518 butacas | `admin/salas`, `modelos/sala-plantilla.ts` |
| **Funciones** | Creación por días de la semana y semanas, sala automática, sin solapamientos, series, modificar una o las siguientes, **cancelar con compensación a los compradores**, no se mueven si tienen ventas, solo desde el estreno, casilla "con preventa", vista por película | `admin/funciones`, SQL 001–003, 008 y 009 |
| **Butacas y compra** | Mapa en tiempo real, reserva de 5 min, máximo configurable, precios (preventa por película y por función, VIP), edad, anónimo o con cuenta, pago simulado, canje con puntos, cupón automático, **uso de crédito** | `cliente/seleccion-butacas`, `compartido/mapa-butacas`, SQL 004, 006, 007, 008 y 009 |
| **QR, PDF y validación** | Código `K7Q2-9XMD`, QR y PDF de la entrada, validación por código (un uso por sección), pantallas de empleados | `utilidades/entrada-pdf.ts`, `empleado/validar-codigo`, SQL 005 |
| **Mis compras y Mi entrada** | Compras de la cuenta con QR, código, PDF y cancelación; el anónimo recupera su entrada con código + email | `compartido/tarjeta-compra`, `cliente/perfil`, `cliente/mi-entrada`, SQL 007 |
| **Cancelación y crédito** | Cancelar hasta 2 h antes (configurable), crédito por el total, puntos ajustados, historial de crédito; el cine puede cancelar una función y compensa a todos | SQL 007 y 008 (`cancelar_compra`, `compensar_compra`, `cancelar_funcion`, `credito_movimientos`), `services/compra-service.ts`, `services/credito-service.ts` |
| **Admin de ventas** | Mapa por función con contadores, recaudado y datos del comprador | `admin/funciones/butacas-funcion` |
| **Empleados** | Asignar y quitar el rol de personal | `admin/empleados` |
| **Cupones y puntos** | Cupón de primera compra (único) y por rango de edad, costo del canje configurable, historial de puntos | `admin/cupones`, `admin/puntos`, SQL 006 |
| **Configuración** | Recargo VIP, máximo de butacas, minutos de reserva, horas de cancelación y máximo de unidades de candy | `admin/configuracion`, `services/configuracion-service.ts` |
| **Catálogo del candy** | Categorías (activas/inactivas, con orden) y productos (imagen obligatoria, sin stock) agrupados por categoría y con buscador; productos de ejemplo con ilustraciones propias | `admin/productos` (+ `crear-modificar` y `categorias`), `services/producto-service.ts`, `services/categoria-producto-service.ts`, `utilidades/subir-imagen.ts`, `public/productos/`, SQL 010 |
| **Candy en la compra** | Paso de candy opcional dentro de la reserva de 5 minutos, que empieza al elegir las butacas, con "Cambiar candy" y "Cambiar butacas" desde el resumen (productos activos por categoría, cantidades con tope configurable, canje de unidades con puntos), cupón y crédito sobre toda la compra, productos en el resumen, en Mis compras, en Mi entrada, en el PDF y en la pantalla del empleado de candy | `cliente/candy`, `cliente/seleccion-butacas`, `compartido/tarjeta-compra`, `empleado/validar-codigo`, `utilidades/entrada-pdf.ts`, SQL 011 y 012 (`compra_items`, `definir_candy_compra`, `confirmar_pago`, `evaluar_codigo`) |
| **Combos** | Combos del candy (precio fijo, N entradas + productos, imagen obligatoria, activo, destacado), advertencia si el precio supera el valor de lo incluido, elección en el paso del candy con cartel de ahorro, cubren butacas no canjeadas con puntos | `admin/combos` (+ `crear-modificar`), `services/combo-service.ts`, `cliente/candy`, `cliente/seleccion-butacas`, `public/combos/`, SQL 013 (`combos`, `combo_items`, `compra_combos`, `guardar_combo`, `validar_combos`, `definir_candy_compra`) |
| **Reseñas y Mis películas** | Reseñas (1–5 estrellas, comentario de hasta 300 caracteres, una por persona y película, editable y borrable, sin moderación) solo para quien vio la película; promedio en el detalle y en la cartelera; componente de estrellas propio; pestaña "Mis películas" en el perfil; el detalle muestra las funciones por día (chips) y avisa si se sale con una reseña sin guardar | `cliente/detalle-pelicula`, `cliente/resenias-pelicula`, `compartido/estrellas`, `cliente/perfil`, `compartido/item-pelicula`, `services/resenia-service.ts`, `pipes/pelicula/puntuacion.pipe.ts`, SQL 014 |
| **Próximamente y alertas** | Sección "Próximamente" bajo la cartelera (estreno futuro y venta cerrada; al abrir la venta pasan a la cartelera), botón "Avisarme" en la tarjeta y en el detalle, aviso en Mi perfil la primera vez que se entra a la app después de abrir la venta; filtros de idioma y formato en el buscador calculados desde las funciones | `cliente/proximamente`, `cliente/boton-alerta`, `compartido/listado-peliculas`, `services/alerta-service.ts`, `utilidades/proximamente.ts`, SQL 015 |
| **Reportes** | Reporte de facturación por día (ventas, candy, crédito, cancelaciones y neto) con totales, sin rango máximo, y exportación a PDF (jsPDF) y a Excel (`write-excel-file`) | `admin/reportes`, `services/reporte-service.ts`, `utilidades/reporte.ts`, `utilidades/reporte-pdf.ts`, `utilidades/reporte-excel.ts`, SQL 016 |
| **Gráficos** | Películas más vistas, productos y combos más vendidos (Top 5) por semana o mes, con Chart.js, tabla equivalente y navegación por período | `admin/graficos`, `compartido/grafico-barras`, `utilidades/periodos.ts`, `services/reporte-service.ts`, SQL 017 |
| **Log de actividad** | Quién hizo qué y cuándo (admin y empleados), escrito por triggers de la base, con el antes y el después de cada cambio; las series de funciones en un solo renglón; filtros por usuario, acción, elemento y fechas | `admin/log`, `services/log-service.ts`, `utilidades/log-detalle.ts`, `pipes/log/`, SQL 018 |
| **Perfil** | Datos, puntos, crédito con historial, Mis compras, notificaciones con "no leídas" | `cliente/perfil` |
| **PWA y hosting** | Manifiesto con accesos directos, íconos propios (normales, maskable y de iOS), service worker con caché de tipografías y pósters (sin datos de Supabase), aviso de versión nueva, aviso de sin conexión, Firebase Hosting con reglas de la SPA y caché de un año para los archivos con código en el nombre | `public/`, `scripts/generar-iconos.cjs`, `ngsw-config.json`, `firebase.json`, `compartido/aviso-version`, `compartido/aviso-conexion` |
| **Formatos** | Pipes por modelo y filtro genérico | `pipes/` |
| **Estilo** | Identidad "cine clásico" con piezas reutilizables (`.ticket`, `.chip`, `.btn`, `.seccion-titulo`), Material ajustado con variables; podio de las más vendidas y tarjeta con talón en Próximamente | `src/styles.css` |
| **Accesibilidad** | Un solo `<main>` con "Saltar al contenido", mapa de butacas con flechas, foco visible, movimiento reducido, botones de 44 px, errores ligados a su campo y contraste medido | `app.html`, `compartido/mapa-butacas`, `styles.css` (ver README 6.29) |
| **Documentos** | Requerimientos con su estado; arquitectura, decisiones, cómo correr y cómo desplegar; guion de defensa | `REQUERIMIENTOS.md`, `README.md`, `docs/GUION_DEFENSA.md` |

**Migraciones SQL** (`supabase/`, en orden): `000` tablas base (`profiles`, `peliculas`, `generos`, bucket de imágenes) · `001` salas y funciones · `002` formato en sala y series · `003` series de funciones
viejas · `004` butacas, compras y reservas · `005` códigos y validación · `006` cupones, puntos y notificaciones ·
`007` mis compras, crédito y cancelación · `008` función cancelada con compensación y preventa por película · `009` funciones solo desde el estreno y preventa por función · `010` productos y categorías del candy · `011` candy en la compra · `012` el candy se agrega sobre la reserva ya hecha · `013` combos · `014` reseñas y Mis películas · `015` Próximamente y alertas de estreno · `016` reporte de facturación · `017` rankings de los gráficos · `018` log de actividad.

**Esqueletos vacíos:** ya no quedan. Ojo: la ruta `/candy` es la pantalla del **empleado**; el paso de candy del
cliente es un componente dentro de la compra (`cliente/candy`), sin ruta propia.

---

## 3. Todo lo que falta

**Esfuerzo:** S (una parte de una sesión) · M (una sesión) · L (una sesión larga o dividir en dos).
**Origen:** número de mail del cliente (ver `README.md`) o `(acordado)` si salió de la conversación.
Los puntos hechos figuran tachados al final de cada tabla.

### A. Compra y cuenta

Todo hecho: ~~A1 Mis compras y Mi entrada · A2 Cancelar con crédito · A3 Función cancelada con compensación ·
A4 Preventa por película · A5 Crédito (movimientos y perfil)~~ (S1, S2 y S3).

### B. Candy bar

~~B1 Productos y categorías~~ → **hecho** (S4). ~~B2 Candy en la compra · B4 Canje por productos · B5 Entrega de candy~~ → **hechos** (S5). ~~B3 Combos~~ → **hecho** (S6).

| ID | Pendiente | Origen | Depende de | Esf. | Puntos a resolver antes de programar |
|----|-----------|--------|-----------|------|------|

### C. Películas y cartelera

| ID | Pendiente | Origen | Depende de | Esf. | Puntos a resolver antes de programar |
|----|-----------|--------|-----------|------|------|

~~C2 Top 3 más vendidas · C6 Esqueletos de cartelera~~ → **hechos** (S1). ~~C1 Reseñas · C4 Mis películas~~ → **hechos** (S7). ~~C3 Próximamente y alertas · C5 Filtros de idioma y formato~~ → **hechos** (S8).

### D. Administración, reportes y auditoría

| ID | Pendiente | Origen | Depende de | Esf. | Puntos a resolver antes de programar |
|----|-----------|--------|-----------|------|------|

~~D1 Reporte de facturación · D2 Exportar a PDF y Excel~~ → **hechos** (S9). ~~D3 Gráficos~~ → **hecho** (S10). ~~D4 Log de actividad~~ → **hecho** (S11).

~~D5 Pantalla de configuración~~ → **hecho** (S1).

### F. Consigna de la entrega

| ID | Pendiente | Origen | Depende de | Esf. | Estado / puntos a resolver |
|----|-----------|--------|-----------|------|------|
| F1 | ~~PWA~~ **Hecha y revisada** (S13): íconos propios, manifiesto, aviso de versión nueva, aviso de sin conexión y caché de tipografías y pósters. Lighthouse corrido sobre la URL publicada (F2). | consigna | — | — | Hecho. |
| F2 | **Despliegue: publicar y verificar.** Los pasos exactos están en el README (sección Despliegue): `ng build`, `firebase deploy --only hosting`, URLs permitidas en Supabase Auth y la lista de verificación (incluye Lighthouse). | consigna | F1 | S | ✔ Hecho: publicado y verificado. |

### Reglas ya acordadas que las próximas sesiones tienen que respetar

- **Cancelación (S2):** se cancela la compra entera, solo con cuenta, hasta `horas_cancelacion` antes. Devuelve el
  **total como crédito**; quita los puntos ganados y devuelve los canjeados; el cupón de primera compra vuelve a estar
  disponible. El anónimo no cancela (no hay cuenta donde acreditar).
- **Crédito ≠ puntos.** El crédito paga (`compras.credito_usado`); los puntos se ganan solo sobre el **dinero**
  pagado, no sobre el crédito.
- **Funciones con entradas vendidas (S3):** no se pueden mover ni cambiar (solo el precio base); se cancelan, y se compensa
  con crédito a los compradores con cuenta (los anónimos se listan para avisarles por fuera). La preventa: la película define días y precio, y cada función se marca "con preventa"; antes del estreno solo se
  venden esas, y no puede haber funciones antes del estreno (si se posterga el estreno, se cancelan con compensación).
- **PWA (S13):** los datos de Supabase nunca se guardan en caché (nada desactualizado); sí el esqueleto, las tipografías y
  los pósters ya vistos; aviso de versión nueva con botón (no se actualiza sola, para no cortar una compra) y barra de sin
  conexión. Los íconos se regeneran con `node scripts/generar-iconos.cjs`.
- **Accesibilidad (S12):** un solo `<main id="contenido">` con enlace para saltar al contenido; mapa de butacas con flechas y una
  sola parada de Tab; foco rojo oscuro; movimiento reducido; botones de 44 px (menos las butacas); errores con `role="alert"`
  y ligados a su campo en los formularios viejos; el 404 sigue redirigiendo a la cartelera. Al agregar pantallas nuevas:
  no llevan `<main>` propio (ya hay uno) y los textos chicos en rojo usan `--rojo-oscuro`.
- **Log de actividad (S11):** solo admin y empleados (nada del cliente); triggers en la base; antes y después en las
  modificaciones; una serie de funciones es un solo renglón; los productos de un combo también quedan; se conserva todo.
  Ojo en la S15: con RLS activa, las funciones de esos triggers tienen que ejecutarse con permisos propios
  (`SECURITY DEFINER`) para poder escribir en `log_actividad`.
- **Gráficos (S10):** Top 5 por semana o mes, por el día de la función, sin compras canceladas; productos sueltos y combos en
  gráficos separados; Chart.js (aprobada) con tabla equivalente.
- **Reporte (S9):** cada compra cuenta el día que se pagó; las canceladas se restan el día en que se cancelan (neto = ventas −
  cancelado); el crédito usado se muestra aparte del dinero cobrado; entradas y candy en columnas separadas; solo se
  listan los días con movimiento; sin rango máximo. Excel con `write-excel-file` (aprobada).
- **Próximamente (S8):** película próxima = estreno futuro y venta cerrada (pasa sola a la cartelera al abrir); alerta
  solo con cuenta; el aviso se genera al entrar a la app (cartelera o perfil) por no haber tareas programadas, una sola
  vez por alerta, y llega a Notificaciones con un enlace a la película.
- **Reseñas (S7):** solo quien vio la película (compra pagada, no cancelada, de una función que ya empezó; no exige
  validar el QR); una por persona y película, editable y borrable; 1 a 5 estrellas y comentario opcional de hasta 300
  caracteres; sin moderación; el autor se muestra como nombre + inicial del apellido. "Mis películas" es una pestaña
  del perfil con filtro Todas / Con reseña / Sin reseñar.
- **Combos (S6):** N entradas + productos a precio fijo, sin vigencia; el precio reemplaza el valor de las entradas
  incluidas (más el de sus productos) y el recargo VIP se paga aparte; el cupón vale sobre todo, el canje con puntos no
  aplica a combos; un combo cubre butacas que no estén pagadas con puntos; con precio mayor al valor suelto se avisa en
  el admin, se deja guardar y no se muestra "Ahorrás"; lo que el combo cobra de más sobre el valor de las entradas
  cuenta como candy para el reporte.
- **Candy en la compra (S5):** siempre con entrada, un solo código; la reserva empieza al elegir las butacas y el candy se define sobre ella (se puede cambiar sin perder el tiempo); el cupón y el crédito
  valen sobre toda la compra; cada producto tiene su `costo_puntos` (vacío = no se canjea); al cancelar se acredita
  **todo** (candy incluido) y no se puede cancelar si el candy ya se entregó. La recaudación por función muestra solo
  las entradas (`candy_subtotal` y `candy_descuento` separan el candy): el reporte de S9 decide cómo mostrar el candy.

- **Catálogo del candy (S4):** sin stock; imagen obligatoria (la exige la base); un producto se muestra solo si él y su
  categoría están activos; no se borra una categoría con productos (se desactiva); `orden` editable en ambos.

~~F3 README con cómo correr y orden de los scripts · F4 Documento de requerimientos (`REQUERIMIENTOS.md`) · F5 Guion de defensa (`docs/GUION_DEFENSA.md`)~~ → **hechos** (S14). ~~F8 Datos de demostración~~ → **descartado**: el contenido ya está cargado en la app.

~~F6 Accesibilidad · F7 Pantallas sin estilizar~~ → **hechos** (S12).

### G. Seguridad (al final de todo)

| ID | Pendiente | Origen | Depende de | Esf. | Puntos a resolver antes de programar |
|----|-----------|--------|-----------|------|------|
| G1 | **Activar RLS en todas las tablas** con políticas por rol, y pasar a `SECURITY DEFINER` las funciones SQL que lo necesiten. Hoy no hay RLS por decisión del proyecto; se revisa **cuando termine todo lo que está en esta hoja de ruta**. | (acordado) | S1 a S14 | L | ¿Qué puede leer un visitante sin sesión? ¿Cómo se protege la compra anónima? ¿El tiempo real de butacas sigue leyendo la tabla? |

### Fuera de esta lista (no se incluyó a propósito)

Quedaron fuera por decisión tuya: el **mapa general del cine** (el cliente no dio luz verde), las **pruebas automáticas**
(los `.spec.ts` son los de plantilla), las **advertencias de compilación** que quedan (el paquete inicial pesa unos 590 kB frente al aviso de 500 kB, y
`perfil.css` pasa el límite de 4 kB por unos 120 bytes; el `RouterLink` sin usar ya se quitó) y la limpieza automática de reservas con `pg_cron`. **RLS ya no está afuera:** quedó
programada como la última sesión (S15, G1). Si se quieren sumar, conviene
agregarlas como una sesión al final.

---

## 4. Orden sugerido y sesiones

```mermaid
flowchart LR
  S1["S1 Mis compras y configuración ✔"]:::hecho --> S2["S2 Cancelación con crédito ✔"]:::hecho
  S2 --> S3["S3 Función cancelada y preventa ✔"]:::hecho
  S3 --> S4["S4 Productos y categorías ✔"]:::hecho
  S4 --> S5["S5 Candy en la compra ✔"]:::hecho
  S5 --> S6["S6 Combos ✔"]:::hecho
  S6 --> S7["S7 Reseñas y Mis películas ✔"]:::hecho
  S7 --> S8["S8 Próximamente y filtros ✔"]:::hecho
  S8 --> S9["S9 Reportes y exportación ✔"]:::hecho
  S9 --> S10["S10 Gráficos ✔"]:::hecho
  S10 --> S11["S11 Log de actividad ✔"]:::hecho
  S11 --> S12["S12 Estilos y accesibilidad ✔"]:::hecho
  S12 --> S13["S13 PWA: verificar ✔"]:::hecho
  S13 --> S14["S14 Despliegue, README y defensa ✔"]:::hecho
  S14 --> S15["S15 Activar RLS"]
  classDef hecho fill:#EAF3E6,stroke:#6FA267,color:#2A1B15
```

| Sesión | Incluye | Estado | Por qué en este lugar |
|--------|---------|--------|-----------------------|
| **S1** | A1, C2, D5, C6 | ✔ Hecha | Resolvió que un anónimo perdía su entrada al cerrar la pestaña. |
| **S2** | A2, A5 | ✔ Hecha | La regla de negocio más delicada, con las compras ya consultables. |
| **S3** | A3, A4 | ✔ Hecha | Terminó el ciclo de funciones y preventa con las compras ya cancelables. |
| **S4** | B1 | ✔ Hecha | Base del candy. |
| **S5** | B2, B4, B5 | ✔ Hecha | Candy dentro de la compra, canje y entrega. Es la más grande del candy. |
| **S6** | B3 | ✔ Hecha | Los combos se apoyan en productos y en la compra con candy. |
| **S7** | C1, C4 | ✔ Hecha | Reseñas, promedio y "Mis películas" (con el componente propio de estrellas). |
| **S8** | C3, C5 | ✔ Hecha | Usa las notificaciones y las reseñas. |
| **S9** | D1, D2 | ✔ Hecha | Necesita ventas reales (con candy) para que el reporte sea completo. |
| **S10** | D3 | ✔ Hecha | Requiere decidir librería o dibujo propio. |
| **S11** | D4 | ✔ Hecha | Mejor al final: hay que registrar todas las acciones que ya existan. |
| **S12** | F6, F7 | ✔ Hecha | Pasada general de estilo y accesibilidad sobre todas las pantallas. |
| **S13** | F1 | ✔ Hecha | **Ahora es solo verificar** la PWA ya armada. |
| **S14** | F2, F3, F4, F5 | ✔ Hecha | Cierre de la entrega. Documentación lista; despliegue publicado y verificado (F2). F8 se descartó. |
| **S15** | G1 | ✔ Hecha | Activar RLS en todas las tablas: script `019_rls.sql` y cambios en butacas, reseñas y búsqueda de entrada. |

Las sesiones se pueden reordenar. Reglas a respetar: **B1 antes que B2**, **C1 antes que C4**, **S12 antes de S13**, y D1
después de tener claro cómo cuentan las cancelaciones.

---

## 5. Reglas fijas (para pegar en cualquier chat nuevo)

```text
Este es un TP de Programación IV (UTN FRA): un sistema de venta de entradas para un cine, en Angular 22 + Supabase.
Se defiende oralmente, así que todo tiene que poder explicarse.

Cómo trabajamos:
1. Hacé preguntas antes de diseñar.
2. Mostrame el plan (tablas, pantallas, reglas) y esperá mi "dale" antes de programar.
3. No agregues librerías ni tecnologías nuevas sin avisarme y que yo las apruebe.
   Ya aprobadas: Angular Material (limitado al formulario de funciones), qrcode, jsPDF, @angular/pwa, write-excel-file
   (Excel) y chart.js (gráficos).
   Sí podés usar, sin preguntar: directivas propias o de Angular, y pipes propios o de Angular.
4. Código explicable y del mismo estilo que el existente. Mirá un componente parecido antes de escribir uno nuevo.

Estilo y tecnología ya decididos (no reabrir):
- Standalone (sin NgModules), signals, Signal Forms, @if/@for, servicios con @Service(), un solo app.routes.ts,
  guards canMatch, carga diferida por ruta.
- Formatos de datos con pipes propios (carpeta pipes/) y el pipe genérico "filtrar". Fechas en hora argentina
  (utilidades/fechas-ar.ts).
- Lo que tiene que cumplirse siempre va en la base (restricciones, triggers, funciones SQL atómicas); Angular solo
  muestra y avisa. Los scripts SQL van numerados en supabase/ (la carpeta se sube al repositorio) y los ejecuto yo.
- CSS propio con variables (src/styles.css): cine clásico, crema/bordó/mostaza, Bungee, Special Elite e Inter.
  Reutilizá .ticket, .chip, .btn, .pagina, .titulo-pagina. Mobile-first en cliente, admin usable en tablet.
- Formularios: resumen "Falta completar" (computed faltantes), no errores sueltos, y canDeactivate.
- Accesibilidad: las pantallas NO llevan <main> propio (hay uno solo en app.html); los textos chicos en rojo usan
  --rojo-oscuro; botones y enlaces con 44 px mínimo; los avisos de error llevan role="alert".
- Los datos de Supabase nunca se guardan en el service worker (no puede haber butacas desactualizadas).
- El sistema NO envía mails: los avisos al usuario van en "Mi perfil → Notificaciones".
- Pago simulado. RLS activa desde la sesión S15 (`019_rls.sql`).
- Crédito (por cancelar) y puntos (por comprar) son cosas distintas. Ver "Reglas ya acordadas" en la hoja de ruta.
- Textos y comentarios en español rioplatense.

Contexto del estado actual (si lo necesitás): docs/HOJA_DE_RUTA.md, REQUERIMIENTOS.md (requerimientos con su estado) y
README.md (arquitectura, decisiones técnicas, cómo correr y desplegar).

Al terminar cada etapa: actualizá REQUERIMIENTOS.md, README.md y docs/HOJA_DE_RUTA.md, dejá el script SQL, verificá que compile con
"ng build" y decime qué tengo que probar (yo pruebo en el navegador y contra Supabase; vos solo podés compilar).
```

---

## 6. Prompts por sesión

Cada prompt asume que ya pegaste (o que la memoria ya aplica) el bloque de la sección 5.
**S1 a S14 ya están hechas**, por eso no tienen prompt.

### S15 — Activar RLS en todas las tablas

```text
Sesión S15 — Seguridad: activar RLS (Row Level Security) en todas las tablas (G1).

Objetivo: que los datos queden protegidos en la base y no solo por la interfaz. Hoy quien tenga la clave pública
(anon) podría leer y modificar tablas directamente. Se hace al final, cuando ya no se agregan más tablas ni pantallas.

Ya existe: todas las tablas sin RLS (decisión del proyecto hasta terminar la hoja de ruta), roles en profiles.rol
(cliente, admin, empleado_entradas, empleado_candy), reglas críticas en funciones SQL, compras sin cuenta (anónimas),
tiempo real sobre compra_butacas.

Alcance:
- Inventario de tablas y de quién tiene que leer/escribir cada una (visitante, cliente, empleado, admin).
- Activar RLS y escribir las políticas por rol, tabla por tabla.
- Revisar las funciones SQL: las que hoy se ejecutan con los permisos de quien las llama y tocan tablas protegidas
  tienen que pasar a SECURITY DEFINER (con search_path fijo y controlando auth.uid() adentro). Incluye las funciones de
  los triggers del log de actividad (S11) y las que leen o escriben tablas de otros roles.
- Probar cada pantalla con cada rol (visitante, cliente, empleados, admin) y el tiempo real de las butacas.
- Actualizar README (sección Seguridad) y dejar el script numerado.

Preguntame antes de diseñar: qué tablas puede leer un visitante sin sesión (cartelera, funciones, butacas), cómo se
protege la compra anónima (código + email), si el tiempo real de las butacas sigue leyendo la tabla o pasa a una
vista segura, y si el log de actividad lo lee solo el admin.

Criterios de aceptación: con la clave pública y sin sesión no se puede leer ni escribir nada que no corresponda; cada
rol puede hacer todo lo que hace hoy y nada más; ninguna pantalla se rompe.
```

---

## 7. Checklist de entrega

- [ ] URL pública funcionando (con HTTPS) y cuentas de prueba para cada rol.
- [ ] Código en GitHub, sin archivos generados (`dist/`, `node_modules/`) ni claves privadas.
- [x] `supabase/` se sube al repositorio y `docs/` no (decisión tomada; `docs/` sigue en `.gitignore`).
- [x] README con arquitectura, decisiones y cómo correr el proyecto (y `REQUERIMIENTOS.md` aparte).
- [x] `REQUERIMIENTOS.md` al día. Mantenerlo al día si cambia algo.
- [x] PWA instalable (verificada con Lighthouse).
- [x] RLS activada en todas las tablas (script `019_rls.sql`) y probada con cada rol (sesión S15).
- [ ] Todos los requerimientos de los 10 mails implementados, o justificados como fuera de alcance.
- [x] Base de datos con datos de demostración: ya está cargada en la app (no hace falta script). Revisar antes de la defensa (ver `docs/GUION_DEFENSA.md`, sección 0).
- [ ] Recorrido de demostración **ensayado con cronómetro** (guion listo en `docs/GUION_DEFENSA.md`).
