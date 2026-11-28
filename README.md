# SILK · Control de herramientas, equipos y andamios con QR

[![CI](https://github.com/kilworl/silk-ilk/actions/workflows/ci.yml/badge.svg)](https://github.com/kilworl/silk-ilk/actions/workflows/ci.yml)

MVP de la **Fase 1 de la plataforma SILK** para **ILK Ingeniería S.A.S.** (reto Reto Tech CUEE, Cartagena):
digitalizar el control de herramientas y andamios para saber **en línea** dónde está cada activo, en qué
proyecto y quién responde por él.

> Escanear → confirmar proyecto y responsable → guardar. Con o sin señal.

## Qué incluye este MVP

| Módulo                          | Estado | Detalle                                                                                                  |
| ------------------------------- | :----: | -------------------------------------------------------------------------------------------------------- |
| Registro de activos             |   ✅   | Código único por tipo (`AND-000001`), marca, serial, ubicación. Alta desde el panel web.                 |
| Etiquetas QR                    |   ✅   | QR `silk://asset/<código>` en la ficha y en impresión por lote desde el navegador.                       |
| Escaneo en campo                |   ✅   | App Flutter con `mobile_scanner`, linterna y entrada manual si la etiqueta está dañada.                  |
| Movimientos                     |   ✅   | Salida a obra, traslado, devolución, envío y retorno de mantenimiento. Máquina de estados en el dominio. |
| Trazabilidad                    |   ✅   | Fecha/hora, usuario, proyecto, responsable, ubicación y GPS por movimiento. Línea de tiempo por activo.  |
| Inventario en línea             |   ✅   | Filtros por estado, tipo, proyecto y búsqueda libre (web y móvil).                                       |
| Alertas                         |   ✅   | Sin devolver (fecha pactada vencida), uso prolongado y mantenimiento prolongado, más resumen por estado. |
| Modo sin conexión               |   ✅   | Cola persistente idempotente y sincronización automática al recuperar señal.                             |
| Usuarios y roles                |   ✅   | JWT con roles `admin`, `bodega`, `campo`, `cliente` y matriz de permisos.                                |
| Evidencias fotográficas         |   ✅   | Subida directa a almacenamiento (disco local o S3) con URL prefirmada. Miniaturas y cola offline.        |
| Exportación Excel/PDF           |   ✅   | Inventario e historial por activo desde la API y el panel web.                                           |
| Movimientos desde la web        |   ✅   | El panel registra salidas, traslados, devoluciones y mantenimiento, con fotos.                           |
| Gestión de usuarios y proyectos |   ✅   | Alta, edición y desactivación desde el panel (rol admin).                                                |
| Carga masiva desde Excel        |   ✅   | Plantilla `.xlsx` descargable, vista previa y reporte de errores por fila. Todo o nada.                  |
| Bitácora de auditoría           |   ✅   | Tabla `audit_log` (quién, acción, entidad, antes/después, fecha) en cada escritura. Vista para admin.    |

## Arquitectura

```mermaid
flowchart LR
  subgraph Campo
    M["📱 App móvil<br/>Flutter · Riverpod"]
    Q[("Hive<br/>caché + cola offline")]
    M <--> Q
  end
  subgraph Oficina
    W["🖥️ Panel web<br/>Next.js · Tailwind"]
  end
  subgraph Nube
    A["⚙️ API REST<br/>Fastify · TypeScript"]
    D[("PostgreSQL")]
    S[("Object storage<br/>disco local / S3")]
    A -- Drizzle ORM --> D
    A -- "claves, no binarios" --> S
  end
  M -- "HTTPS + JWT<br/>/movements/sync" --> A
  M -. "PUT prefirmado" .-> S
  W -- "HTTPS + JWT<br/>(server-side)" --> A
  W -. "PUT prefirmado" .-> S
```

Cada app sigue **Clean Architecture** con dependencias apuntando hacia el dominio:

```mermaid
flowchart TB
  P["Presentación / HTTP<br/>(páginas, rutas Fastify, widgets)"] --> U
  I["Infraestructura / Data<br/>(Drizzle, HTTP, Hive, QR)"] --> U
  U["Aplicación<br/>(casos de uso + puertos)"] --> DOM["Dominio<br/>(entidades, reglas, máquina de estados)"]
```

### Máquina de estados de un activo

```mermaid
stateDiagram-v2
  [*] --> disponible: alta
  disponible --> en_uso: salida a obra
  en_uso --> en_uso: traslado
  en_uso --> disponible: devolución
  disponible --> mantenimiento: envío a mantenimiento
  en_uso --> mantenimiento: envío a mantenimiento
  mantenimiento --> disponible: retorno
```

## Estructura del repositorio

```
silk-ilk/
├── apps/
│   ├── api/       # Node 22 · Fastify 5 · Drizzle · PostgreSQL · Zod · JWT · Vitest
│   │   └── src/{domain,application,infrastructure,interfaces/http}
│   ├── web/       # Next.js 16 (App Router) · React 19 · Tailwind 4 · Vitest
│   │   └── src/{domain,application,infrastructure,presentation,app}
│   └── mobile/    # Flutter 3.50 · Riverpod 3 · go_router · mobile_scanner · Hive CE
│       └── lib/{core,features/{auth,assets,catalog,movements}/{domain,data,presentation}}
├── docs/
│   ├── adr/                # Decisiones de arquitectura
│   └── manual-de-uso.md    # Manual corto por rol
├── docker-compose.yml
└── .github/workflows/ci.yml
```

## Puesta en marcha local

Requisitos: Node 22+, Docker (o un PostgreSQL 15+), Flutter 3.50+.

```bash
# 1. Base de datos
docker compose up -d postgres

# 2. Dependencias de API y web
npm install

# 3. API
cp apps/api/.env.example apps/api/.env   # ajusta JWT_SECRET, SEED_DEFAULT_PASSWORD y PUBLIC_URL
# STORAGE_DRIVER=local (por defecto) o s3. Las fotos no se guardan en Postgres.
npm run db:migrate -w @silk/api
npm run db:seed -w @silk/api             # usuarios demo *@silk.local y 2 proyectos
npm run dev -w @silk/api                 # http://localhost:3333

# 4. Panel web
cp apps/web/.env.example apps/web/.env.local
npm run dev -w @silk/web                 # http://localhost:3000

# 5. App móvil
cd apps/mobile
flutter pub get
flutter run --dart-define=SILK_API_URL=http://10.0.2.2:3333/api/v1
```

Usuarios demo (contraseña = `SEED_DEFAULT_PASSWORD` de tu `.env`): `admin@silk.local`, `bodega@silk.local`,
`campo@silk.local`, `cliente@silk.local`.

## API

Base: `/api/v1` · Autenticación: `Authorization: Bearer <token>`

| Método  | Ruta                           | Roles                | Descripción                                                                        |
| ------- | ------------------------------ | -------------------- | ---------------------------------------------------------------------------------- |
| POST    | `/auth/login`                  | público              | Devuelve token JWT y usuario                                                       |
| GET     | `/auth/me`                     | todos                | Usuario de la sesión                                                               |
| GET     | `/assets`                      | todos                | Inventario: `status`, `type`, `projectId`, `responsibleId`, `q`, `limit`, `offset` |
| POST    | `/assets`                      | admin, bodega        | Alta de activo (genera código y QR)                                                |
| GET     | `/assets/:id`                  | todos                | Ficha + movimientos permitidos                                                     |
| GET     | `/assets/qr/:code`             | todos                | Resuelve el contenido escaneado de un QR                                           |
| GET     | `/assets/:id/movements`        | todos                | Historial paginado, con URLs firmadas de evidencias                                |
| GET     | `/assets/export`               | todos salvo campo    | Inventario en Excel (`xlsx`) o PDF                                                 |
| GET     | `/assets/:id/movements/export` | todos salvo campo    | Historial del activo en Excel o PDF                                                |
| POST    | `/uploads/presign`             | admin, bodega, campo | URL prefirmada para subir una foto (máx. 8 MB, JPEG/PNG/WebP)                      |
| PUT/GET | `/uploads/object`              | firma HMAC           | Adaptador local (dev). En S3 el cliente habla con el bucket                        |
| POST    | `/movements`                   | admin, bodega, campo | Registra un movimiento (idempotente por `clientId`, `photoKeys` opcionales)        |
| POST    | `/movements/sync`              | admin, bodega, campo | Sincroniza en lote la cola offline                                                 |
| GET     | `/projects` · POST `/projects` | todos · admin        | Listar y crear proyectos                                                           |
| PATCH   | `/projects/:id`                | admin                | Editar o desactivar un proyecto                                                    |
| GET     | `/users`                       | admin, bodega, campo | Responsables asignables (`includeInactive` solo admin)                             |
| POST    | `/users` · PATCH `/users/:id`  | admin                | Alta, cambio de rol/clave o desactivación                                          |
| GET     | `/alerts`                      | admin, bodega        | Alertas + resumen por estado                                                       |
| GET     | `/assets/import/template`      | admin, bodega        | Plantilla Excel de carga masiva (con lista de tipos e instrucciones)               |
| POST    | `/assets/import`               | admin, bodega        | Cuerpo binario `.xlsx` (máx. 4 MB, 1.000 filas). `?dryRun=true` solo valida        |
| GET     | `/audit-log`                   | admin                | Bitácora: `action`, `entityType`, `entityId`, `actorId`, `from`, `to`, paginada    |

Errores con forma uniforme: `{ "error": { "code": "INVALID_TRANSITION", "message": "..." } }`
(`400` validación, `401`, `403`, `404`, `409` conflicto, `422` transición inválida).
La importación responde `201` si cargó, `200` en vista previa y `422` con `{ errors: [{ row, column, message }] }`
si alguna fila es inválida (en ese caso no se crea ningún activo).

## Calidad

```bash
npm run lint      # ESLint + tsc (API y web)
npm test          # Vitest (API y web)
npm run build
npm run format:check
cd apps/mobile && flutter analyze && flutter test
```

- **API:** pruebas de dominio (máquina de estados, alertas, QR), casos de uso con repositorios en memoria y
  pruebas HTTP con `fastify.inject()`.
- **Web:** pruebas de dominio y casos de uso con gateways falsos.
- **Mobile:** pruebas de dominio, casos de uso (mocktail), repositorios (cola offline, caché) y widget de login.
- **CI:** GitHub Actions ejecuta lint, pruebas, build y migraciones contra Postgres en cada push y PR.

## Demo en la nube

| Pieza     | URL                                                                      |
| --------- | ------------------------------------------------------------------------ |
| Panel web | [silk-web-blush.vercel.app](https://silk-web-blush.vercel.app)           |
| API       | [silk-api-tau.vercel.app/health](https://silk-api-tau.vercel.app/health) |

Vercel (web y API como función) + Neon (Postgres y almacenamiento S3 de evidencias), todo en capa
gratuita. Detalles en [`docs/despliegue.md`](docs/despliegue.md). Las credenciales demo se entregan
aparte; no están en el repositorio.

## Manual de uso

Guía corta por rol (bodega, campo, admin): [`docs/manual-de-uso.md`](docs/manual-de-uso.md).

## Decisiones de arquitectura

Ver [`docs/adr`](docs/adr/README.md): monorepo, Clean Architecture, stack de la API, sincronización offline,
Riverpod, formato de QR y almacenamiento de evidencias.

## Hoja de ruta

- Refresh tokens y documentación OpenAPI.
- Escribir la bitácora en la misma transacción que el cambio (patrón outbox); hoy se escribe justo después.
- Distribución de la app (Play Store / TestFlight) y dominio propio.
- Siguientes módulos SILK: proyectos y tareas de campo, área de clientes, tableros e indicadores.

## Licencia

Código propiedad del autor, desarrollado para el reto SILK de ILK Ingeniería S.A.S. Todas las dependencias son
open source.
