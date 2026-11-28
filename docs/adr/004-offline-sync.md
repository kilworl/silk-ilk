# ADR 004 · Modo offline: cola idempotente y conflictos

**Contexto.** En obra la señal es intermitente. El registro de movimientos no puede depender de la red, y
reenviar no debe duplicar datos.

**Decisión.**

1. Cada movimiento nace en el celular con un `clientId` (UUID v4) y la hora real `occurredAt`.
2. Si no hay señal (o ya hay cola pendiente, para respetar el orden), se guarda en una cola persistente
   (Hive CE). El activo se actualiza localmente con su estado proyectado para poder seguir operando.
3. Al recuperar conexión se envía la cola en lote a `POST /movements/sync`.
4. El servidor es **idempotente** por `clientId` (restricción `UNIQUE`): un reintento devuelve `duplicate`.
5. Cada elemento se procesa en orden cronológico y de forma independiente. Se rechaza si:
   - la transición no es válida para el estado actual (`INVALID_TRANSITION`), o
   - existe un movimiento posterior ya aplicado (`CONFLICT`, el registro offline quedó obsoleto).
6. La concurrencia en línea se controla con **bloqueo optimista** (`assets.version`).
7. Los rechazados quedan visibles en el celular con el motivo para revisión y descarte manual.

**Consecuencias.** Sin pérdidas ni duplicados; los conflictos se resuelven por fecha y quedan trazables.
Pendiente para siguientes iteraciones: fotos como evidencia en la cola (subida diferida) y resolución asistida
de conflictos desde el panel web.
