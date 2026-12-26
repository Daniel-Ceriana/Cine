# Picture House

Sistema de venta de entradas para un cine: cartelera, selección de butacas en tiempo real, compra de entradas y candy,
puntos y crédito, validación de entradas por código QR y panel de administración con reportes y gráficos.
PWA hecha con **Angular 22** y **Supabase** (autenticación, PostgreSQL con RLS, almacenamiento y tiempo real).

> Este README se está rehaciendo como presentación del proyecto (pruebas automáticas, CI y escáner de QR en camino).

## Cómo correrlo

El repositorio tiene tres partes (npm workspaces): `web/` (Angular), `api/` (NestJS, en construcción) y `compartido/`
(tipos que usan las dos). Se instala todo junto desde la raíz:

```bash
npm install
```

**Web** (las cuentas, el catálogo, el candy y los beneficios ya usan la API, que tiene que estar corriendo; el resto sigue en Supabase):

```bash
# Crear un proyecto de Supabase, poner la URL y la clave pública en web/src/environments/environment.ts
# y ejecutar en orden los scripts de supabase/ (000 a 021) en el SQL Editor.
npm run web                  # http://localhost:4200
cd web && firebase deploy    # publicar (NO desde la rama nest: está a mitad de la migración)
```

**API** (necesita Docker Desktop abierto):

```bash
cp api/.env.example api/.env # la primera vez: completar JWT_SECRET (el archivo explica cómo generarla)
npm run base                 # Postgres en Docker (npm run base:parar para frenarlo)
npm run api                  # http://localhost:3000/api — aplica las migraciones pendientes al arrancar
npm run datos -w api         # carga catálogo, candy, beneficios y compras de prueba (vacía antes los de la base local)
```

- Documentación de la API (Swagger): http://localhost:3000/api/docs
- Estado de la API y la base: http://localhost:3000/api/salud
- Pruebas: `npm test` (web y API); `npm run test:e2e -w api` (necesita la base levantada; usa una aparte, `cine_pruebas`)

El paso a paso completo (cuentas, roles, despliegue en Firebase Hosting) está en
[`docs-tp/README-TP.md`](docs-tp/README-TP.md); desde la migración a NestJS, esos comandos se corren dentro de `web/`.

## Alcance del TP de la facultad

El proyecto nació como Trabajo Práctico de **Programación IV (UTN FRA, 2026 C2)**. Ese alcance quedó documentado aparte y
se conserva tal cual:

- [`docs-tp/REQUERIMIENTOS.md`](docs-tp/REQUERIMIENTOS.md): requerimientos del cliente, reglas de negocio y estado de cada punto.
- [`docs-tp/README-TP.md`](docs-tp/README-TP.md): arquitectura, decisiones técnicas, base de datos, seguridad (RLS) y despliegue.
- [`docs-tp/Requerimientos.odt`](docs-tp/Requerimientos.odt): documento original de requerimientos.

Autor: Daniel Ceriana
