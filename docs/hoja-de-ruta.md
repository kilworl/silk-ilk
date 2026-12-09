# Hoja de Ruta — Plataforma SILK (ILK Ingeniería S.A.S.)

Esta hoja de ruta define la evolución progresiva de **SILK** a partir del **MVP de Fase 1 (Control Digital de Herramientas, Equipos y Andamios con QR)** ya operativo, aprovechando la misma base modular (`apps/api`, `apps/web`, `apps/mobile`), el esquema de usuarios/roles, proyectos, auditoría inmutable y sincronización offline sin rehacer lo construido.

---

## Resumen de estado actual — Fase 1 (Completada)

| Capacidad                                                                                         | Estado    |
| ------------------------------------------------------------------------------------------------- | --------- |
| Inventario digital con código único QR e impresión de etiquetas                                   | Operativo |
| App móvil (Android / iOS) con escáner QR, fotos, GPS y modo offline                               | Operativo |
| Registro de movimientos (salidas, traslados, devoluciones, mantenimiento y tipos personalizables) | Operativo |
| Trazabilidad completa, auditoría inmutable y exportación a Excel/PDF                              | Operativo |
| Carga masiva de inventario inicial desde Excel con validación por fila                            | Operativo |
| Alertas automáticas con guía integrada y umbrales configurables (Admin / Bodega)                  | Operativo |
| Roles (`admin`, `bodega`, `campo`, `cliente`) con aislamiento de proyectos por cliente            | Operativo |

---

## Evolución Modular — Fase 2 en adelante

Cada fase se entrega en iteraciones ágiles de **2 a 3 semanas**, sumando tablas y casos de uso nuevos sobre la misma arquitectura hexagonal (`domain → application → infrastructure → interfaces`).

### Fase 2A — Avance de obra y bitácora de campo (Semanas 1–4)

**Objetivo:** reemplazar los reportes manuales por evidencias en línea desde obra.

- **Estructura de proyectos (WBS / Actividades):** hitos, actividades con peso porcentual, fechas planeadas y responsables asignados.
- **Reporte diario desde celular (offline-first):** registro de porcentaje de avance, notas de campo, **fotos, videos cortos y archivos adjuntos** (PDF/planos) reutilizando `ObjectStorage` (S3/R2).
- **Bitácora digital de obra:** línea de tiempo cronológica por proyecto consolidando movimientos de equipos + avances de tareas + novedades de seguridad (ISO 45001) y calidad (ISO 9001).

### Fase 2B — Control de costos, horas-hombre, incidencias y Curva S (Semanas 5–8)

**Objetivo:** visibilidad gerencial en tiempo real sobre cumplimiento, rendimiento y presupuesto.

- **Curva S automática:** comparación de avance planeado vs. ejecutado por semana/mes sobre los pesos de las actividades del proyecto.
- **Registro de horas-hombre (H-H) y cuadrillas:** captura diaria por actividad y especialidad (obra civil, metalmecánica, electricidad) para calcular rendimientos reales vs. presupuestados.
- **Control de costos e incidencias:** vinculación de costos de materiales, alquileres de equipos/andamios, órdenes de cambio e incidencias con severidad y estado de cierre.
- **Tablero gerencial ampliado:** KPIs de desviación de cronograma (SPI), costo (CPI), productividad y reportes ejecutivos descargables en PDF/Excel.

### Fase 2C — Área de clientes, mensajería y satisfacción (Semanas 9–12)

**Objetivo:** diferenciador comercial y transparencia total frente a clientes industriales de la Costa Caribe.

- **Portal de cliente dedicado:** vista filtrada automáticamente por los proyectos asignados al cliente (`user_projects`), con línea de tiempo visual, galería de evidencias aprobadas y Curva S en línea.
- **Mensajería contextual por proyecto/hito:** canal trazable entre el cliente y el director de obra/bodega, reduciendo la dispersión en WhatsApp y correos sueltos.
- **Encuestas de satisfacción automatizadas:** disparadas al cierre de hitos o proyectos (calificación 1–5 + comentarios), alimentando indicadores del sistema de gestión ISO 9001.

---

## Por qué no se rehace nada entre fases

1. **Identidad y permisos compartidos:** el modelo de `users`, `roles`, `user_projects` y `audit_log` de Fase 1 soporta directamente el portal de clientes y las aprobaciones de Fase 2.
2. **Almacenamiento de evidencias reutilizable:** el pipeline de carga firmada (`presignUpload`) ya admite fotos y se extiende a video/PDF cambiando únicamente los tipos MIME permitidos.
3. **Motor offline listo en móvil:** la cola local con `hive_ce` y `clientId` idempotente se reutiliza para enviar reportes diarios de avance y horas-hombre desde plantas industriales sin señal.
4. **Nube y respaldo:** PostgreSQL administrado (Neon) + almacenamiento S3/R2 + despliegue continuo (Vercel / GitHub Actions) escalan horizontalmente conforme crecen los proyectos.
