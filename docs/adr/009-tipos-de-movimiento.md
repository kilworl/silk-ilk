# ADR 009 · Tipos de movimiento configurables

**Contexto.** Hasta ahora SILK tenía cinco tipos de movimiento fijos (salida, traslado, devolución,
envío y retorno de mantenimiento), un mapa `TRANSITIONS` en el dominio y un `enum` de Postgres.
Para ILK eso era poco: faltaban préstamos, daños, pérdidas, bajas e inspecciones, y cada empresa u
obra puede necesitar los suyos (cuarentena, calibración, certificación…). Cambiar código y base de
datos por cada tipo nuevo no escala.

**Decisión.**

- **El tipo es un dato, no un enum.** `MovementTypeDefinition` describe un tipo: código, nombre,
  descripción, estados desde los que aplica, estado resultante (o _sin cambio_) y si exige proyecto,
  responsable o fotos. `planMovement` recibe el catálogo (por defecto, los del sistema) y la máquina
  de estados se deriva de esas definiciones. No hay tablas de transiciones aparte.
- **Tipos del sistema en código, tipos propios en base de datos.** Los 11 tipos fijos
  (`BUILT_IN_MOVEMENT_TYPES`) viven en el dominio con `system: true` y no se pueden editar. Solo los
  personalizados están en la tabla `movement_types`. El servicio `MovementTypeCatalog` los une.
- **Tipos nuevos fijos:** `prestamo`, `baja`, `reporte_perdida`, `recuperacion`, `reporte_dano` e
  `inspeccion`, con tres estados nuevos: `prestado`, `danado` y `perdido`. `baja` sigue siendo
  terminal. Un estado «en manos de alguien» (`en_uso`, `prestado`) fija proyecto y responsable; los
  demás los liberan; _sin cambio_ los conserva.
- **Solo el administrador** crea y edita tipos (permiso `movementType:manage`). Cada alta o edición
  queda en la bitácora (`movement_type.create` / `movement_type.update`). El código no se puede
  cambiar ni reutilizar. En vez de borrar, se **desactiva**: el historial conserva el nombre.
- **Reglas de coherencia al crear un tipo** (dominio): al menos un estado de origen, `baja` no es
  origen, un resultado «en uso» exige proyecto y responsable, «prestado» exige responsable y un tipo
  que no asigna no puede pedir proyecto.
- **Evidencia obligatoria** por tipo (`requiresPhotos`): la API rechaza el movimiento sin fotos.
- **Migración:** `movements.type` pasa de `enum` a `varchar(40)`; el `enum` de estados y los de la
  bitácora ganan valores nuevos. Los movimientos existentes no cambian.
- **Contrato compatible:** `allowedMovements` sigue siendo un arreglo de códigos; `allowedMovementTypes`
  trae las definiciones completas. La app móvil publicada antes de este cambio sigue leyendo la ficha.
- **Web y móvil leen las definiciones** (`GET /movement-types`) para armar el formulario: lista de
  tipos permitidos, campos obligatorios/opcionales y foto requerida. La app guarda las definiciones
  junto con el catálogo de proyectos y personas en Hive, así que funcionan sin señal. Un código que la
  app no conoce (p. ej. un tipo creado después de su última sincronización) se muestra con un nombre
  legible en el historial, pero no se ofrece para registrar.

**Consecuencias.**

- Un tipo creado o editado por el admin se ve en la app tras su próxima sincronización de catálogo;
  hasta entonces el celular usa la copia anterior. La API siempre valida con la definición vigente.
- Si un admin edita las reglas de un tipo mientras hay movimientos offline pendientes de ese tipo, la
  API aplica las reglas nuevas al sincronizar y puede rechazarlos con el motivo.
- Los tipos del sistema son inmutables a propósito: reportes e historial dependen de su significado.
- El tipo «traslado» conserva una regla especial en el dominio (debe cambiar proyecto o responsable).
