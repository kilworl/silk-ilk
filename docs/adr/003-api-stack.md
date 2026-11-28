# ADR 003 · Fastify + Drizzle + PostgreSQL para la API

**Contexto.** Se necesita una API REST tipada, liviana y fácil de desplegar, con un modelo relacional
(activos, movimientos, proyectos, usuarios) y migraciones versionadas. Todo debe ser open source.

**Decisión.**

- **Fastify 5** por rendimiento, plugins oficiales (JWT, CORS) y `inject()` para pruebas HTTP sin red.
- **Drizzle ORM** (sin binarios nativos, SQL explícito) con migraciones SQL generadas por `drizzle-kit`
  y versionadas en `apps/api/drizzle/`.
- **Zod** para validar entrada en el borde HTTP y la configuración (`env.ts` falla rápido).
- **JWT** con roles `admin`, `bodega`, `campo`, `cliente`; matriz de permisos en el dominio.
- **bcryptjs** (12 rondas) para contraseñas.

**Consecuencias.** Arranque rápido y sin magia. Si se requiere documentación OpenAPI automática, se puede
agregar `@fastify/swagger` reutilizando los esquemas Zod.
