# Supervisiones Claro

App web mobile-first para supervisiones de campo a clientes PDR de Claro Nicaragua.

## Estado actual (Fase 1)

- Monorepo npm: `web` (React + Vite + TypeScript + Tailwind) y `api` (Fastify + TypeScript).
- Supabase self-hosted recortado en Docker: PostgreSQL, GoTrue (Auth), PostgREST y Envoy (`api-gw`).
- Login, perfil con cambio de contraseña, configuración de empresa/logo/radio GPS, sucursales y administración de usuarios.
- RBAC y RLS en base; API de administración de usuarios con `service_role` solo en el servidor.
- Fases siguientes: clientes/CSV/constructor, captura GPS/fotos/WhatsApp/offline, dashboard/mapa/respaldos.

## Estructura

```text
api/                      Fastify API + migrador
supabase/migrations/      SQL versionado (0001_base, 0002_rls)
supabase/docker/          Configuración de Envoy y scripts init de Postgres
web/                      SPA React
scripts/generate-secrets.mjs
scripts/smoke.mjs
compose.yaml              Stack completo de producción/laboratorio
compose.dev.yaml          Override local para exponer Postgres y gateway en loopback
```

## Desarrollo local (Windows)

Requisitos: Node 24+, npm 11+, Docker Desktop/Engine con Compose.

Trabaja en una ruta local (no en Google Drive) para evitar fallos de `npm.cmd` con rutas UNC:

```powershell
cd C:\Users\Donald\SupervisionesClaro
npm.cmd install
```

Genera secretos y crea `.env` (no se sube a git):

```powershell
node scripts/generate-secrets.mjs
```

Copia `.env.example` a `.env` y pega la salida. Completa `VITE_SUPABASE_ANON_KEY` con `ANON_KEY` y define las credenciales de `BOOTSTRAP_ADMIN_*`. Para desarrollo local no hace falta escribir `DATABASE_URL` ni las variables `SUPABASE_*`: `npm run dev:api` carga el `.env` de la raíz y deriva `DATABASE_URL` desde `POSTGRES_PASSWORD`, `SUPABASE_URL=http://localhost:8000` y las llaves desde `ANON_KEY`/`SERVICE_ROLE_KEY`.

Levanta solo el stack Supabase en local:

```powershell
docker compose -f compose.yaml -f compose.dev.yaml up -d db auth rest api-gw
```

Si es la primera vez, espera a que `auth` cree el esquema `auth`. Luego arranca API y web en dos terminales:

```powershell
npm.cmd run dev:api
npm.cmd run dev:web
```

Abre `http://localhost:5173`. Vite hace proxy same-origin de `/api` y `/supabase`; por eso el `.env` de desarrollo usa `VITE_SUPABASE_URL=http://localhost:5173/supabase` y `VITE_API_URL=http://localhost:5173/api`.

Stack completo en Docker local:

```powershell
docker compose up -d --build
```

Queda en `http://localhost:8080` (solo loopback). El `.env` debe tener `PUBLIC_APP_URL=http://localhost:8080` y `WEB_PORT=8080`.

Pruebas:

```powershell
npm.cmd test
npm.cmd run typecheck
npm.cmd run build
node scripts/smoke.mjs
```

Notas:
- Las pruebas de RLS usan PGlite (Postgres WASM) y no necesitan Docker.
- `docker compose down -v` borra la base local y vuelve a ejecutar los scripts de init. No lo uses en producción.
- `SMOKE_BASE_URL` permite apuntar el smoke test a otra URL.

## Variables de entorno

| Variable | Uso |
| --- | --- |
| `PUBLIC_APP_URL` | URL pública sin barra final. Se usa para Auth, CORS y build de la SPA. |
| `WEB_PORT` | Puerto local del contenedor `web` (default 8080). |
| `POSTGRES_PASSWORD`, `JWT_SECRET`, `ANON_KEY`, `SERVICE_ROLE_KEY`, `JWT_EXPIRY` | Stack Supabase. Generar con `scripts/generate-secrets.mjs`. |
| `BOOTSTRAP_ADMIN_EMAIL`, `BOOTSTRAP_ADMIN_PASSWORD`, `BOOTSTRAP_ADMIN_NOMBRE` | Crean el primer admin si no existe ninguno. |
| `ADDITIONAL_REDIRECT_URLS` | Opcional. |

No publiques los puertos 5432, 8000, 9999 ni 3000. `compose.yaml` solo publica `web` en `127.0.0.1:${WEB_PORT}`.

## Despliegue en laboratorio (Coolify + Tailscale)

El servidor de laboratorio es Ubuntu con Coolify y Traefik en 80/443. Tailscale se usa solo para dar HTTPS al laboratorio sin tocar 80/443 ni los otros proyectos.

### 1. Tailscale en el servidor

Por SSH al servidor (requiere contraseña de sudo y autorizar el equipo en el navegador):

```bash
curl -fsSL https://tailscale.com/install.sh | sh
sudo tailscale up --accept-dns=false --accept-routes=false
```

Abre la URL de autorización que imprime el comando e inicia sesión. En la consola de Tailscale habilita **MagicDNS** y **HTTPS certificates** (DNS → HTTPS Certificates). Obtén el nombre DNS del servidor, por ejemplo con:

```bash
tailscale status
```

La URL del laboratorio será `https://<nombre>.<tailnet>.ts.net`.

### 2. Coolify

1. Crea un proyecto y agrega un recurso **Public Repository** apuntando a `https://github.com/donaldlop93/SupervisionesClaro`, rama `fase-1-base` (o `main` cuando se fusione), con **Docker Compose** como build pack y `compose.yaml` como ruta.
2. Define las variables de entorno del proyecto (base de datos y secretos):
   - `PUBLIC_APP_URL=https://<nombre>.<tailnet>.ts.net`
   - `WEB_PORT=8080`
   - `POSTGRES_PASSWORD`, `JWT_SECRET`, `ANON_KEY`, `SERVICE_ROLE_KEY`, `JWT_EXPIRY=3600`
   - `BOOTSTRAP_ADMIN_EMAIL`, `BOOTSTRAP_ADMIN_PASSWORD` (fuerte), `BOOTSTRAP_ADMIN_NOMBRE`
3. No configures dominio de Traefik para este recurso: la SPA queda publicada solo en `127.0.0.1:8080` del servidor.
4. Despliega. La API aplica migraciones y crea el admin inicial en el primer arranque.
5. Publica el puerto con Tailscale Serve (reemplaza la contraseña de sudo cuando la pida):

```bash
sudo tailscale serve --bg --https=443 http://127.0.0.1:8080
tailscale serve status
```

6. Verifica desde tu PC:

```powershell
$env:SMOKE_BASE_URL = 'https://<nombre>.<tailnet>.ts.net'
node scripts/smoke.mjs
```

El script toma las credenciales de `.env` local; si en Coolify usaste otras, pásalas por variables de entorno antes de ejecutarlo.

### Seguridad y operación

- No guardes `.env` ni claves en git. `service_role` y `POSTGRES_PASSWORD` son secretos.
- Tras el primer inicio de sesión, cambia la contraseña del admin en **Perfil**.
- Desactivar un usuario lo banea en Auth y lo marca inactivo; no se borra su historial.
- No se puede desactivar ni degradar al último admin activo.
- El admin no puede cambiar su propio rol ni desactivarse si es el último admin activo.
- Rotar secretos de Supabase requiere regenerar `ANON_KEY`/`SERVICE_ROLE_KEY`/`JWT_SECRET` y redesplegar con la base recreada (fase de laboratorio).

## Fases siguientes

2. Clientes PDR, importación CSV con vista previa (solo admin), constructor de encuestas por módulos, semilla PDR y RLS por alcance.
3. Captura en campo: GPS/Haversine, fotos WebP a Cloudflare R2, WhatsApp, historial, PWA offline con IndexedDB y outbox idempotente.
4. Dashboard, KPIs, gráficos, mapa Leaflet, respaldos diarios a R2 y migración al VPS oficial con dominio público.
