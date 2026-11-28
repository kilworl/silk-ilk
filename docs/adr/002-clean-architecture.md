# ADR 002 · Clean Architecture / hexagonal en todas las apps

**Contexto.** SILK crecerá con nuevos módulos (proyectos, tareas de campo, clientes, tableros). El núcleo de
activos debe poder reutilizarse sin rehacerse, y las reglas de negocio deben probarse sin base de datos ni UI.

**Decisión.**

- **API:** `domain` (entidades y reglas puras) → `application` (casos de uso + puertos) →
  `infrastructure` (Drizzle, bcrypt, config) e `interfaces/http` (Fastify). Composition root en `container.ts`.
- **Web:** `domain` → `application` (casos de uso con gateways) → `infrastructure` (HTTP, cookies, QR) →
  `presentation` + `app/` (rutas de Next.js).
- **Mobile:** por feature, `domain` / `data` / `presentation`, con Riverpod como contenedor de dependencias.
- Reglas SOLID aplicadas de forma pragmática: una responsabilidad por caso de uso (SRP), dependencias
  hacia interfaces (DIP), repositorios segregados por agregado (ISP).
- ESLint (`no-restricted-imports`) impide que el dominio importe capas externas.

**Consecuencias.** Más archivos que un CRUD directo, a cambio de pruebas rápidas y aisladas y de poder cambiar
Postgres, el framework HTTP o el almacenamiento local sin tocar reglas. Se evita la sobreingeniería: sin
CQRS, eventos ni mappers donde no aportan.
