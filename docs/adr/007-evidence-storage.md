# ADR 007 · Evidencias fotográficas fuera de Postgres

**Contexto.** Cada movimiento puede llevar fotos de evidencia. Guardar los binarios en
PostgreSQL inflaría la base, retrasaría los respaldos y haría pesada la API. El celular
además trabaja con poca señal: hay que poder encolar las fotos y subirlas cuando vuelva
la red, sin pasar el archivo por el backend.

**Decisión.**

- Puerto `ObjectStorage` en la capa de aplicación. En desarrollo, `LocalDiskStorage`
  guarda en disco y firma URLs HMAC (`PUT`/`GET /api/v1/uploads/object`). En
  producción, `S3ObjectStorage` usa un bucket S3 compatible (p. ej. MinIO, Garage,
  Cloudflare R2) con URLs prefirmadas. No hay MinIO obligatorio en local.
- El cliente pide `POST /uploads/presign`, sube el archivo directo a la URL firmada y
  al registrar el movimiento solo envía las claves (`photoKeys`). En Postgres queda
  `movement_photos` con `object_key` y `thumb_key`, nunca el binario.
- Las miniaturas (máx. 400 px, JPEG) se generan al confirmar el movimiento, no al
  subir, para no dejar huérfanos si se abandona la carga.
- Las claves deben comenzar por `evidence/<id del usuario>/` para que nadie adjunte
  archivos ajenos.
- En la app, `image_picker` + compresión JPEG; si no hay señal, las rutas locales
  quedan en la cola Hive y se suben en la sincronización.

**Consecuencias.** La API no carga con el peso de las fotos. Cambiar de disco local a
S3 no toca el dominio. Hay que rotar el secreto de firma (el `JWT_SECRET` en local) y
configurar CORS para `PUT` en el bucket de producción.
