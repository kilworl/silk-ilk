# ADR 008 · Bitácora de auditoría y carga masiva desde Excel

**Contexto.** ILK necesita saber quién cambió qué (activos, movimientos, proyectos y usuarios) y
arrancar SILK con su inventario existente, que hoy vive en hojas de Excel.

**Decisión.**

- **Bitácora append-only** (`audit_log`): actor, rol, acción, entidad, `before`/`after` en `jsonb`
  y fecha. El puerto `AuditLogRepository` solo expone `append` y `list`: no hay update ni delete.
- El servicio de aplicación `AuditTrail` lo invocan los casos de uso de escritura después de
  persistir. Quita secretos (`passwordHash`, `password`, `token`) y serializa fechas en ISO-8601.
  Un movimiento deja dos entradas: el movimiento creado y el antes/después del activo.
- **Carga masiva** en tres capas: reglas puras en el dominio (`inventory-import.ts`: encabezados,
  tipos con alias, límites, seriales repetidos), caso de uso `ImportInventoryUseCase` (todo o nada,
  `dryRun` para vista previa, reserva atómica de secuencias por tipo) y adaptador
  `ExcelJsSpreadsheetGateway` detrás del puerto `SpreadsheetGateway`.
- El panel envía el `.xlsx` como cuerpo binario (sin multipart): menos dependencias y funciona igual
  en servidor y en funciones serverless (límite 4 MB).

**Consecuencias.**

- La bitácora se escribe justo después del cambio, no en la misma transacción. Si la escritura de
  auditoría fallara, el cambio ya estaría guardado. Siguiente paso: patrón outbox o pasar la
  transacción por un _unit of work_.
- Todo o nada evita inventarios a medias, a cambio de que el usuario corrija el archivo completo.
