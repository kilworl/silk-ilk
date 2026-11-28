# ADR 001 · Monorepo con tres apps

**Contexto.** El MVP tiene app móvil, panel web y API que evolucionan juntos (mismo modelo de activos y
movimientos). Un equipo pequeño necesita cambios atómicos y una sola CI.

**Decisión.** Un repositorio con `apps/api`, `apps/web` (npm workspaces) y `apps/mobile` (Flutter, gestionado
con `pub`). Documentación y ADR en `docs/`.

**Consecuencias.** Un PR puede tocar contrato y clientes a la vez. La CI ejecuta un job por app. Si el
equipo crece, se puede extraer un paquete compartido de contratos (OpenAPI) sin mover las apps.
