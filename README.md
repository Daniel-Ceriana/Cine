# Picture House

[![CI](https://github.com/Daniel-Ceriana/Cine/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/Daniel-Ceriana/Cine/actions/workflows/ci.yml)
[![Licencia MIT](https://img.shields.io/badge/licencia-MIT-blue)](LICENSE)

*[Read this in English](README.en.md)*

Sistema de venta de entradas para un cine: cartelera, butacas en tiempo real, compra de entradas y candy, puntos y crédito,
validación en la puerta y un panel de administración con reportes y gráficos. Hecho con **Angular 22**, **NestJS 12** y **PostgreSQL**.

### ▶ [Probar la demo](https://picture-house-cine.vercel.app)

No hace falta registrarse: en **Iniciar sesión** hay un botón para entrar como cliente, empleado o administrador. Se puede
tocar todo, porque los datos vuelven solos a su versión original. Si nadie la usó en un rato, la primera carga puede tardar
hasta un minuto: el servidor gratuito se duerme.

La API tiene su [documentación interactiva](https://cine-qm2s.onrender.com/api/docs) (Swagger).

**Comprar sin cuenta, de la cartelera al QR**

![Una compra completa: película, butacas, candy, datos y entrada con QR](docs/capturas/compra.gif)

**El mapa en vivo:** lo que toma una persona (izquierda) aparece ocupado en el celular de la otra, y se libera si cancela

![Dos pantallas con el mismo mapa: las butacas reservadas en una cambian solas en la otra](docs/capturas/mapa-en-vivo.gif)

| Cartelera | Elegir butacas |
|---|---|
| ![Cartelera con la película más vendida](docs/capturas/cartelera.jpg) | ![Mapa de butacas y resumen de la compra](docs/capturas/butacas.jpg) |

| Gráficos del administrador | Validación en el celular |
|---|---|
| ![Gráfico de ventas por día](docs/capturas/graficos.jpg) | <img src="docs/capturas/validacion-celular.jpg" alt="Pantalla para validar una entrada" width="260"> |

## Qué hace

- **Cliente:** compra con o sin cuenta. Elige butacas en un mapa que se actualiza en vivo, suma candy, paga (pago simulado) y recibe la
  entrada con código y QR, también en PDF. Junta puntos, recibe crédito si cancela, reseña lo que vio y pide avisos de estrenos.
- **Empleado:** escanea el QR con la cámara, o escribe el código, en la puerta y en el candy. El mismo código sirve una sola vez en cada sector.
- **Administrador:** películas, salas, funciones, candy, cupones, 2x1, puntos y personal. Tiene reportes en PDF y Excel, gráficos y un
  registro de quién cambió qué.
- **PWA:** se instala en el celular o la computadora.

## Cómo está hecho

```mermaid
flowchart LR
  N[Navegador] -->|página y /api| V[Vercel<br>Angular]
  V -->|reenvía /api| R[Render<br>API en NestJS]
  N -->|mapa en vivo| R
  R --> B[(Neon<br>PostgreSQL)]
  R --> O[OpenAI<br>moderación de textos]
  R --> C[Cloudinary<br>imágenes]
  N --> C
```

| Carpeta | Qué hay |
|---|---|
| `web/` | Angular: signals, Signal Forms, componentes standalone y service worker |
| `api/` | NestJS: TypeORM con migraciones en SQL, validación con class-validator y Swagger |
| `recorridos/` | Las pruebas en el navegador, con la web y la API juntas |
| `compartido/` | Los tipos que usan las dos partes: si cambia una respuesta de la API, la web deja de compilar |

## Decisiones técnicas

- **Dos personas no pueden comprar la misma butaca.** Lo garantiza un índice único en la base, no solo el código: si los dos pedidos llegan
  a la vez, uno gana y el otro recibe un aviso.
- **Los precios los calcula el servidor.** La web manda lo que se eligió y muestra lo que contesta la API. Si algo cambia antes de pagar, se
  muestra la cuenta nueva y hay que confirmarla.
- **Mapa en vivo con Server-Sent Events.** La información va en un solo sentido, así que no hacía falta WebSocket.
- **Sesión en dos partes.** Un token corto en memoria y uno largo en una cookie que JavaScript no puede leer, que cambia en cada renovación.
  Si aparece uno ya reemplazado, se cierra la sesión.
- **Cerrado por defecto.** Toda ruta pide sesión salvo que se marque como pública. Una prueba le pregunta a Nest todas sus rutas y falla si hay
  alguna sin declarar quién la puede usar.
- **Una demo pública que se cuida sola.** Vuelve a su versión original 4 horas después del primer cambio o al empezar el día. Los emails
  ajenos salen tapados, los textos pasan por una lista de palabras y por OpenAI, y hay un límite de pedidos por persona.
- **De Supabase a una API propia.** La primera versión tenía las reglas en funciones SQL y permisos por fila. Pasarlas a NestJS permitió
  probarlas, compartir los tipos con la web y dejar la lógica en un solo lugar.

El detalle, con las alternativas descartadas, está en [`docs/PLAN_BACKEND.md`](docs/PLAN_BACKEND.md).

## Pruebas

- **API:** 159 unitarias y 229 de punta a punta contra un PostgreSQL real, incluidos los casos de dos pedidos a la vez.
- **Web:** 224 de componentes, servicios, permisos de las pantallas y utilidades.
- **En el navegador:** 5 recorridos con Playwright, con la web y la API de verdad: comprar sin cuenta, iniciar sesión en el medio de la compra,
  dos personas en el mapa en vivo, escanear una entrada con la cámara y crear una función. Los 3 de la compra corren también en tamaño celular.
- **Integración continua:** con cada cambio en `main` y en cada pull request, GitHub Actions instala todo de cero, compila y corre todas
  las pruebas ([`ci.yml`](.github/workflows/ci.yml)).

```bash
npm test                    # web y API
npm run test:e2e -w api     # de punta a punta: necesita la base levantada y usa una aparte
npm run recorridos          # en el navegador: también con la base levantada y una aparte
```

La primera vez, los recorridos necesitan su navegador: `npx playwright install chromium`, desde la carpeta `recorridos/`.
Los GIFs de arriba también los graba Playwright, contra datos de ejemplo: `npm run gifs`.

## Cómo correrlo

Hace falta **Node 24** y **Docker**. Todo se corre desde la raíz:

```bash
npm install
cp api/.env.example api/.env     # y completar JWT_SECRET: el archivo explica cómo generarla
npm run base                     # PostgreSQL en Docker
npm run datos -w api             # catálogo y compras de ejemplo (vacía antes la base local)
npm run api                      # http://localhost:3000/api
npm run web                      # http://localhost:4200, en otra terminal
```

Cloudinary y OpenAI son opcionales: sin sus claves anda todo menos subir imágenes, y los textos se revisan solo con la lista de
palabras. Cómo se publica: [`docs/PUBLICACION.md`](docs/PUBLICACION.md).

## Siguientes pasos

- Cobrar de verdad, con un proveedor de pagos. Hoy el pago es simulado.
- Mandar emails: recuperar la contraseña, confirmar la cuenta y enviar la entrada.

## Origen

Nació como Trabajo Práctico de **Programación IV (UTN FRA, 2026)** y después se amplió por cuenta propia. El alcance original, con
Supabase y Firebase, se conserva en [`docs-tp/`](docs-tp/README-TP.md).

Autor: Daniel Ceriana

## Licencia

El código se puede usar con la licencia [MIT](LICENSE). No incluye los pósters ni los nombres de películas reales que aparecen como
ejemplo: son de sus dueños.
