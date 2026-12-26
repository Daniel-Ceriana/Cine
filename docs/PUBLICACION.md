# Publicación (P5h)

Cómo está publicado Picture House y los pasos para dejarlo andando.

```mermaid
flowchart LR
  N[Navegador] -->|página y /api| V[Vercel<br>web]
  V -->|/api + clave secreta| R[Render<br>API Nest]
  N -->|mapa en vivo| R
  R --> B[(Neon<br>Postgres)]
  R --> O[OpenAI<br>moderación]
  R --> C[Cloudinary<br>subidas]
  N -->|imágenes| C
```

| Qué | Dónde |
|---|---|
| Web | https://picture-house-cine.vercel.app (Vercel, carpeta `web/`, configuración en `web/vercel.json`) |
| API | https://cine-qm2s.onrender.com/api/docs (Render, servicio `cine-qm2s`) |
| Base | Neon, conexión directa (sin `-pooler`) |
| Dirección vieja | Firebase, solo redirige (`web/firebase.json` y `web/redireccion-firebase/`) |

Si la web cambia de nombre: `web/redireccion-firebase/index.html`. Si cambia la dirección de la API: `web/vercel.json` (dos veces) y
`web/src/app/services/butaca-service.ts`.

## Variables

| Variable | Render | Vercel |
|---|---|---|
| `CLAVE_PROXY` | sí | la misma |
| `OPENAI_API_KEY` | sí | — |
| `MODO_DEMO=si`, `ACCESO_RAPIDO=si` | sí | — |
| `DATABASE_URL`, `JWT_SECRET`, `CLOUDINARY_URL`, `PROPIETARIO_EMAIL`, `PROPIETARIO_PASSWORD` | ya estaban | — |

Qué es cada una: `api/.env.example`.

## Pasos

### 1. Render
1. [x] Subir `nest`. Render publica solo.
2. [x] Generar la clave y guardarla a mano, que se usa dos veces:
   `node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"`
3. [x] En **Environment**, cargar `CLAVE_PROXY`, `OPENAI_API_KEY`, `MODO_DEMO=si` y `ACCESO_RAPIDO=si`. **`MODO_DEMO=si` vacía la base de Neon** y
   carga los datos originales.
4. [ ] En **Logs** tiene que aparecer "Demo al día (… ms)". Anotar cuánto tardó.
5. [x] Abrir `/api/promociones-2x1`: tiene que devolver los 7 días.

### 2. Vercel
`main` todavía tiene la app anterior, sin la carpeta `web/`. Por eso la primera publicación sale mal o muestra la app vieja: es
esperable, y se corrige en el paso 3.
1. [x] **Add New → Project**, importar el repositorio `Cine` y ponerle de nombre `picture-house-cine`.
2. [x] En **Environment Variables**, cargar `CLAVE_PROXY` con el mismo valor que en Render. Publicar.
3. [x] En **Settings** del proyecto:
   - **Root Directory:** `web`, con la opción de incluir los archivos de afuera de esa carpeta prendida (la web usa `compartido/`).
   - **Node.js Version:** 24.x.
   - La rama de producción (**Environments → Production → Branch Tracking**): `nest`.
4. [x] Volver a publicar desde `nest`: con un commit nuevo, o en **Deployments → Create Deployment** con la rama `nest`.
5. [x] Abrir la web: tiene que verse el cartel de demo y la cartelera.

### 3. Prueba en producción (2026-12-26)
- [x] **Límite por persona.** El intento de login 11 da 429, también inventando `x-forwarded-for`, `x-real-ip`, `x-vercel-forwarded-for` o la clave.
  Entrar por la web y directo a Render suma en la misma cuenta: Vercel informa la IP verdadera.
- [x] **Mapa en vivo** entre dos personas, con más de 2 minutos abierto y una sola conexión.
- [x] **Compra completa:** sin cuenta, inicio de sesión en el medio, puntos, crédito, PDF y cancelación. Recargar mantiene todo.
- [x] **Las 12 pantallas del admin,** validación, reportes en PDF y Excel, Swagger y moderación con OpenAI.
- [x] **Celular:** sin desbordes y se puede instalar. Primera carga con el servidor despierto: 1,7 s.
- [ ] Primera visita con Render dormido: cuánto tarda y qué se ve.
- [ ] Reinicio de la demo con el botón del propietario.

### 4. Cierre
1. [ ] Pasar `nest` a `main` y dejar Render y Vercel mirando `main`.
2. [ ] Redirección de Firebase, desde `web/`: `npx firebase-tools deploy --only hosting`. Recién con la web nueva probada.
3. [ ] Copia de Supabase (abajo).
4. [ ] Dos semanas después de publicar, borrar el proyecto de Supabase. Fecha: 9/1/2027, si la web nueva anduvo bien

## Copia de Supabase
Con Docker prendido, desde la raíz del repositorio y en PowerShell. La dirección sale del panel de Supabase: **Connect → Session pooler**, sin la
contraseña, que la pide el comando. La copia queda en `copias/`, que git ignora porque tiene emails.

```powershell
mkdir copias
docker run --rm -it -v "${PWD}/copias:/copias" postgres:17 pg_dump "DIRECCION" -W -n public -n auth -Fc -f /copias/supabase.dump
docker run --rm -v "${PWD}/copias:/copias" postgres:17 pg_restore --list /copias/supabase.dump
```

El segundo comando no restaura nada: lista lo que hay adentro, para comprobar que la copia se puede leer.
