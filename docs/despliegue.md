# Despliegue (demo en la nube, capa gratuita)

| Pieza      | Dónde                                         | Notas                                                            |
| ---------- | --------------------------------------------- | ---------------------------------------------------------------- |
| Panel web  | Vercel (proyecto `silk-web`, raíz `apps/web`) | Next.js. Variable `SILK_API_URL`.                                |
| API REST   | Vercel Functions (proyecto `silk-api`)        | Fastify dentro de una función Node.js (`apps/api/api/index.js`). |
| PostgreSQL | Neon (serverless Postgres)                    | Cadena con `-pooler` (PgBouncer); pool de 3 por instancia.       |
| Evidencias | Neon Object Storage (S3 compatible)           | `STORAGE_DRIVER=s3`, bucket privado, URLs prefirmadas.           |

## Cómo funciona la API en serverless

- `src/bootstrap.ts` arma la app (adaptadores reales + HTTP) y lo comparten `src/main.ts`
  (servidor tradicional / contenedor) y `src/serverless.ts` (función). La app se construye una vez
  por instancia y se reutiliza entre invocaciones.
- `apps/api/vercel.json` compila con `tsc` y reescribe todas las rutas a la función.
- El cuerpo de las peticiones en funciones tiene un límite de 4,5 MB: por eso la carga masiva
  acepta archivos de hasta 4 MB y las fotos van directo al bucket con URL prefirmada.

## Variables de entorno

API: `DATABASE_URL`, `JWT_SECRET`, `JWT_EXPIRES_IN`, `CORS_ORIGIN`, `PUBLIC_URL`, `NODE_ENV=production`,
`STORAGE_DRIVER=s3`, `S3_ENDPOINT`, `S3_REGION`, `S3_BUCKET`, `S3_ACCESS_KEY_ID`,
`S3_SECRET_ACCESS_KEY`, `S3_FORCE_PATH_STYLE=true`, `NODEJS_HELPERS=0` (Fastify lee el cuerpo
crudo de la petición).

Web: `SILK_API_URL=https://<api>/api/v1`.

Los secretos viven solo en el panel de Vercel; nunca en el repositorio.

## Pasos

```bash
# Migraciones contra la base de producción (desde una máquina con acceso a Postgres)
DATABASE_URL=... npm run db:migrate -w @silk/api
DATABASE_URL=... SEED_DEFAULT_PASSWORD=... npm run db:seed -w @silk/api

# Orden: migrar PRIMERO y desplegar la API después (0003 agrega los tipos de movimiento
# configurables y es compatible con la versión anterior de la API), luego la web.

# Desplegar (desde la raíz del monorepo; cada proyecto de Vercel tiene su "Root Directory")
vercel deploy --prod   # con el proyecto silk-api o silk-web enlazado
```

## App móvil apuntando a la nube

```bash
cd apps/mobile
flutter build apk --release --dart-define=SILK_API_URL=https://<api>/api/v1
```
