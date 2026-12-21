# Guion de defensa — Picture House

Para ensayar y tener a mano el día de la defensa oral. Está pensado para unos **12 minutos de demostración** y después
las preguntas. Las preguntas más probables están contestadas en la sección 2, con foco en los tres temas que más te
preocupan: **las reglas en la base**, **sin RLS y el pago simulado**, y **candy, combos y log**.

---

## 0. Antes de empezar (15 minutos antes)

**Qué tener abierto**
- La dirección pública de Firebase en una ventana, y `localhost:4200` como respaldo si falla internet.
- **Una segunda ventana en modo incógnito** en la misma función, para mostrar el tiempo real de las butacas.
- El **editor SQL de Supabase** en otra pestaña (por si te piden ver una función o un trigger).
- Este guion y el `README.md`.

**Qué datos tienen que estar cargados**
- Una película en cartelera con **funciones hoy o mañana** y con el resto de la semana.
- Una película **próxima** (estreno futuro y sin venta abierta) para mostrar "Próximamente" y "Avisarme".
- Al menos un **combo activo** y productos con **costo en puntos** (para canjear).
- Un **cupón de primera compra** activo.
- Cuatro cuentas, con la sesión ya iniciada o a mano la contraseña:
  - **Admin.**
  - **Empleado de entradas** y **empleado de candy**.
  - **Cliente con historial:** con una compra de una función que ya pasó (para dejar una reseña), puntos y algo de
    crédito (se consigue comprando y cancelando).
  - **Cliente nuevo**, sin compras, para mostrar el cupón de primera compra.
- Una compra pagada de una función que empiece pronto, para validar la entrada (se habilita **60 minutos antes** de la
  función).

---

## 1. Recorrido de la demostración (≈ 12 min)

| Min | Pantalla | Qué mostrar y qué decir |
|-----|----------|-------------------------|
| 1 | **Cartelera** | El podio de las más vendidas (últimos 30 días). Filtros por género, idioma y formato: las opciones salen de las funciones que existen. Sección **Próximamente** y el botón **Avisarme**. |
| 1 | **Detalle de película** | Promedio de reseñas, chips de días (se ve un día a la vez) y las funciones con su precio. Mencionar que la preventa y el precio vigente se calculan por función. |
| 3 | **Compra** | Elegir butacas. En la **ventana de incógnito** mostrar que las reservadas aparecen como "en proceso" **en tiempo real**. Paso del candy: sumar un **combo**, un producto y canjear una unidad con **puntos**. Resumen: se ve el cupón, el crédito y los puntos que se ganan. Pagar (**pago simulado**) y mostrar el **QR y el PDF**. |
| 1 | **Perfil** | Mis compras: cancelar una (vuelve **como crédito**, no como dinero). Mis películas y notificaciones. |
| 2 | **Empleados** | Empleado de entradas: validar el código → funciona; repetirlo → **rechaza** (un solo uso). Empleado de candy: entrega la lista de productos, incluyendo los del combo. |
| 3 | **Admin** | Home por temas. **Crear una serie de funciones** (sala asignada sola; intentar solaparla). Un combo con un precio mayor al valor suelto: **advertencia, pero deja guardar**. **Reportes:** exportar a PDF y a Excel. **Gráficos.** **Log:** se ve la serie como **un solo renglón** y la validación del empleado. |
| 1 | **PWA** | Instalar la app, mostrar el ícono, modo sin conexión (la barra de aviso) y, si hay dos versiones, el aviso de versión nueva. |

**Orden que conviene:** hacer la compra con el cliente *antes* de pasar a los empleados y al admin, así el código recién
generado se valida en vivo y los reportes y el log ya tienen movimiento para mostrar.

---

## 2. Preguntas probables y respuestas

### A. "¿Por qué las reglas están en la base de datos y no en Angular?"

**Respuesta corta.** Porque lo que tiene que cumplirse *siempre* no puede depender de la interfaz: cualquiera con la clave
pública puede llamar a la base sin pasar por mi pantalla. Angular muestra y avisa; la base decide.

**Ejemplos concretos para dar:**
- **Que nadie compre la misma butaca dos veces:** un **índice único parcial** sobre `compra_butacas (funcion_id,
  butaca_codigo)` cuando el estado es reservada o vendida. Si dos personas la piden a la vez, la base acepta una y
  rechaza la otra. Aunque la pantalla de las dos diga "libre", no se puede vender dos veces.
- **Que dos funciones no se pisen en una sala:** una restricción `EXCLUDE USING gist` sobre `(sala, rango de tiempo)`.
  Funciona aunque dos administradores programen a la vez.
- **El precio se calcula en la base:** `reservar_butacas` recalcula todo (preventa, VIP, cupón, crédito, puntos). Lo que
  se ve en Angular es solo una copia para mostrar antes de reservar.
- **Atomicidad:** cada operación crítica es una **función SQL**, o sea una transacción: o se hace todo o no se hace nada
  (por ejemplo, si una butaca falla, no queda otra tomada a medias).

**Si preguntan "¿no es más difícil de mantener?":** sí, hay un costo. Por eso los scripts están **numerados y
versionados** (`supabase/000` a `018`), y la única regla duplicada a propósito (el precio vigente) está documentada
en el README (sección 6.14), con la base como fuente de verdad.

### B. "¿Por qué no hay RLS?" y "¿por qué el pago es simulado?"

**Sobre RLS (decirlo de frente).**
- Es **una decisión consciente y documentada**, no un olvido: prioricé terminar todas las funcionalidades y dejé RLS
  como **última etapa** (sesión S15 de la hoja de ruta), para activarla de una vez con todas las tablas ya definidas y
  probar cada rol.
- **El riesgo existe y lo sé:** hoy, quien tenga la clave pública podría leer o modificar tablas directamente,
  salteando la interfaz. Los *guards* de Angular protegen la navegación, no los datos.
- **Qué lo mitiga hoy:** las reglas críticas (reservas, precios, cupones, validaciones, cancelaciones) están en
  funciones y restricciones de la base, así que no se pueden violar aunque se saltee la pantalla. Lo que no queda
  cubierto es la *lectura y escritura directa* de tablas.
- **Qué haría:** activar RLS en todas las tablas con políticas por rol (cliente, empleados, admin), y pasar a
  `SECURITY DEFINER` las funciones que tocan tablas protegidas, controlando `auth.uid()` adentro. Incluye las funciones
  de los triggers del log.
- **Qué NO diría:** que la clave pública es "secreta". Es una clave pensada para el navegador; la protección real es RLS.

**Sobre el pago simulado.**
- No manejo datos de tarjeta: sería inseguro y fuera del alcance del TP. El modelo **ya está preparado** para una
  pasarela: la compra nace *pendiente* y pasa a *pagada* solo con `confirmar_pago`, que es atómico y revalida que la
  reserva siga vigente.
- Para reemplazarlo: la pasarela confirmaría el pago (con una *Edge Function* o un *webhook*) y esa función llamaría a
  `confirmar_pago`. El resto del sistema no cambia.

### C. "Explicá cómo funcionan los combos y el log"

**El precio de un combo.** Es un precio fijo que **reemplaza** el valor de las entradas que incluye (al precio de esa
función) y de sus productos. El recargo VIP de cada butaca se paga aparte. El cupón vale sobre toda la compra; el combo
no se paga con puntos.

> Ejemplo: entrada a $8.000. **Combo Pareja** = 2 entradas + pochoclos grandes + 2 gaseosas, a **$27.000**.
> Por separado serían 16.000 + 8.500 + 7.000 = **$31.500** → "Ahorrás $4.500".
> Con 2 butacas y 1 combo: subtotal = butacas (16.000) − entradas cubiertas (16.000) + combo (27.000) = **$27.000**.

**Por qué guardo nombre y precio en `compra_items` / `compra_combos`:** son una *foto* del momento de la compra; si
después el admin cambia un precio o renombra un producto, el historial no cambia.

**El reporte y el combo.** Para que "Recaudado en entradas" siga siendo solo de la película, del precio del combo el
valor de las entradas cuenta como entradas y **lo que sobra cuenta como candy**. En el ejemplo: 16.000 entradas y
11.000 candy.

**Cómo funciona el log.**
- Lo escribe la **base con triggers**: no hay que acordarse de registrar nada en cada pantalla y no se puede saltear
  desde la aplicación. Un trigger genérico compara la fila vieja con la nueva y guarda solo lo que cambió, con el
  **antes y el después**.
- **Una acción, un renglón:** crear una serie de funciones escribe una fila por función, pero el log las junta en un
  renglón por transacción (con `txid_current()` y un índice único parcial). Lo mismo con los productos de un combo.
- Se guarda **el nombre y el rol del usuario al momento**: el log se sigue entendiendo si después cambian.
- **Qué no registra:** las acciones de los clientes y las que se hacen sin sesión (por ejemplo, desde el editor SQL).
  Los **cambios de rol** se registran siempre, para que se note si alguien se lo cambia sin ser admin.
- **Limitación:** hoy la tabla del log se podría leer con la clave pública (sin RLS).

### D. Otras preguntas que pueden aparecer

| Pregunta | Respuesta breve |
|----------|-----------------|
| ¿Cómo se actualiza el mapa en tiempo real? | Supabase **Realtime** sobre `compra_butacas`, más un refresco cada 15 segundos de respaldo. Cuando alguien reserva, las demás pantallas se enteran. |
| ¿Qué pasa si alguien reserva y no paga? | La reserva dura **5 minutos** (configurable). Se libera sola al vencer o al salir de la pantalla; también se limpian las vencidas al reservar. |
| ¿Por qué crédito y puntos son distintos? | El **crédito** es plata a favor (se genera al cancelar y paga compras). Los **puntos** premian comprar (1 por peso pagado en dinero) y se canjean. Un canje con puntos no genera puntos. |
| ¿Por qué un solo `SupabaseService`? | Un único cliente evita sesiones duplicadas y concentra la configuración. Los demás servicios solo lo usan. |
| ¿Por qué Signals y Signal Forms? | Estado reactivo simple, sin RxJS para el estado de pantalla; las validaciones salen de `computed` ("Falta completar"). |
| ¿Por qué `canMatch` y no `canActivate`? | Se evalúa al *elegir* la ruta, antes de cargar su código; combinado con carga diferida, el código del admin no se descarga para un cliente. |
| ¿Qué se cachea sin conexión? | El esqueleto de la app, tipografías y pósters ya vistos. **Nunca** los datos de Supabase: así no puede aparecer una butaca desactualizada como libre. |
| ¿Por qué Chart.js y `write-excel-file`? | Las dos se consultaron y se aprobaron entre varias opciones por peso y licencia (Chart.js ≈ 61 kB comprimidos y `write-excel-file` ≈ 20 kB), y se cargan solo al abrir su pantalla. |
| ¿Accesibilidad? | Un solo `<main>`, "Saltar al contenido", mapa de butacas con teclado (Tab + flechas), foco visible, movimiento reducido, botones de 44 px, errores ligados a su campo y contraste medido. |
| ¿Cómo se prueba? | Hay pruebas manuales por rol y por flujo. No hay pruebas automáticas propias: lo digo sin vueltas. |

---

## 3. Limitaciones conocidas (decirlas antes de que las encuentren)

- **Sin RLS** (programada como última etapa).
- **Pago simulado.**
- **Sin pruebas automáticas** propias.
- **El build tiene dos avisos** (paquete inicial ≈ 590 kB frente a un aviso de 500 kB, y `perfil.css` por unos 120 bytes
  sobre 4 kB). Casi todo el peso es Angular y Supabase; ~63 kB son de Angular Material y se podrían sacar del paquete
  inicial moviendo sus proveedores al formulario de funciones.
- **Sin conexión,** la barra avisa pero cada pantalla muestra su propio error.
- **Sin cámara de QR:** el empleado escribe el código.
- **Una dirección inexistente** redirige a la cartelera (no hay página 404).

---

## 4. Cierre sugerido (30 segundos)

> "Construí un sistema completo de venta de entradas con candy, combos, puntos y crédito, y un panel de administración
> con reportes, gráficos y log. La decisión central fue poner las reglas que no pueden fallar en la base de datos, y
> dejar a Angular la tarea de mostrar y avisar. Quedan dos cosas que reconozco: RLS, que está planificada como última
> etapa, y el pago, que es simulado, pero el modelo ya está listo para una pasarela real."
