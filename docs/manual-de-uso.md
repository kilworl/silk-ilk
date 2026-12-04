# Manual de uso · SILK

Guía corta para el día a día en bodega, en obra y en la oficina. SILK tiene dos
pantallas: el **panel web** (computador) y la **app móvil** (celular Android).

> Regla de oro: **escanear → confirmar proyecto y responsable → guardar.** Con o sin señal.

## Conceptos

| Término     | Qué es                                                                                   |
| ----------- | ---------------------------------------------------------------------------------------- |
| Activo      | Herramienta, equipo, andamio o componente con un código único, p. ej. `AND-000123`.      |
| Etiqueta QR | Adhesivo con el código del activo. Se imprime desde el panel en lote.                    |
| Movimiento  | Cada cambio o novedad de un activo: salida, traslado, préstamo, daño, inspección, etc.   |
| Estado      | `disponible`, `en uso`, `prestado`, `mantenimiento`, `dañado`, `perdido` o `baja`.       |
| Bitácora    | Registro de auditoría: quién hizo qué, cuándo y qué cambió. Solo la ve el administrador. |

## Roles

| Rol     | Puede                                                                                    |
| ------- | ---------------------------------------------------------------------------------------- |
| Admin   | Todo: usuarios, proyectos, inventario, carga masiva, movimientos, reportes y bitácora.   |
| Bodega  | Registrar activos (uno a uno o desde Excel), imprimir etiquetas, movimientos y reportes. |
| Campo   | Escanear y registrar movimientos desde la obra, con GPS y fotos. Consultar inventario.   |
| Cliente | Consultar inventario y descargar reportes. No modifica nada.                             |

---

## Bodega

### Registrar activos uno a uno

1. Panel web → **Inventario** → **+ Nuevo activo**.
2. Elige el tipo, escribe el nombre (mínimo 3 letras) y, si los tienes, marca, serial y ubicación.
3. Guarda. SILK asigna el código (`HER-`, `EQP-`, `AND-`, `COM-`) y muestra el QR en la ficha.

### Carga masiva desde Excel

1. **Inventario** → **Carga masiva** → descarga la **plantilla de inventario (.xlsx)**.
2. En la hoja _Inventario_ llena una fila por activo desde la fila 2. Columnas:
   - **Tipo** (obligatorio): `herramienta`, `equipo`, `andamio` o `componente` (hay lista desplegable).
   - **Nombre** (obligatorio): entre 3 y 120 caracteres.
   - **Marca**, **Serial** y **Ubicación** (opcionales). El serial no puede repetirse.
   - **No escribas el código**: SILK lo asigna al importar.
3. Borra las filas de ejemplo, guarda y sube el archivo.
4. Pulsa **Validar**: verás cuántas filas están bien y la lista de errores por fila y columna, sin
   guardar nada. Corrige en el Excel y vuelve a validar.
5. Pulsa **Importar**. Si alguna fila tiene errores **no se carga nada** (todo o nada), así nunca
   queda un inventario a medias.
6. Al terminar, usa **Imprimir etiquetas QR de lo importado** y pega cada etiqueta en su activo.

Límites: 1.000 filas y 4 MB por archivo. Si tienes más, divide el Excel.

### Imprimir etiquetas

**Etiquetas QR** → filtra por tipo o estado → **Imprimir etiquetas** (hasta 100 por hoja). Pega la
etiqueta en una zona plana y visible; si se daña, en la app se puede escribir el código a mano.

### Entregar y recibir

- **Salida a obra:** escanea el activo, elige proyecto, responsable y, si aplica, fecha pactada de
  devolución. Agrega foto si sale con daños visibles.
- **Devolución:** escanea al recibir; el activo vuelve a `disponible` en bodega.
- **Mantenimiento:** _Envío a mantenimiento_ al sacarlo y _Retorno de mantenimiento_ al recibirlo.
- **Préstamo:** para entregarlo a un tercero u otra área. Pide responsable; el proyecto es opcional.
  Se cierra con **Devolución a bodega** y aparece en alertas si pasa la fecha pactada.

### Tipos de movimiento

Qué se puede registrar depende del estado del activo. El panel y la app solo ofrecen lo que aplica.

| Tipo                     | Desde                             | Queda         | Exige                 |
| ------------------------ | --------------------------------- | ------------- | --------------------- |
| Salida a obra            | disponible                        | en uso        | proyecto, responsable |
| Traslado                 | en uso                            | en uso        | proyecto, responsable |
| Devolución a bodega      | en uso, prestado                  | disponible    | —                     |
| Préstamo                 | disponible                        | prestado      | responsable           |
| Envío a mantenimiento    | disponible, en uso, dañado        | mantenimiento | —                     |
| Retorno de mantenimiento | mantenimiento                     | disponible    | —                     |
| Reporte de daño          | disponible, en uso, prestado      | dañado        | **foto**              |
| Reporte de pérdida       | disponible, en uso, prestado      | perdido       | —                     |
| Recuperación             | perdido                           | disponible    | —                     |
| Baja definitiva          | disponible, mantenimiento, dañado | baja (final)  | —                     |
| Inspección               | todos menos perdido y baja        | sin cambio    | **foto**              |

_Sin cambio_ significa que solo deja registro (fecha, GPS, fotos, comentario) y el activo conserva
su estado, proyecto y responsable. Además de estos, el administrador puede crear los suyos.

---

## Campo (residente, almacenista de obra)

1. Abre la app e inicia sesión con tu correo y contraseña.
2. Toca **Escanear QR** y apunta a la etiqueta (usa la linterna si está oscuro). Si no lee, toca
   **Escribir código** e ingresa, p. ej., `AND-000123`.
3. En la ficha verás estado, obra y responsable actuales, y solo los movimientos permitidos.
4. Elige el movimiento (p. ej. **Traslado**), confirma proyecto y responsable, agrega una nota y
   hasta 5 fotos (**Cámara** o **Galería**). La app guarda el GPS automáticamente.
5. Toca **Guardar**.

**Sin señal:** el movimiento queda en **Movimientos sin enviar** y se envía solo cuando vuelve la
red. No lo repitas: cada movimiento tiene un identificador y la API ignora duplicados. Si la API
lo rechaza (p. ej. otra persona ya movió ese activo), queda marcado con ⚠ y el motivo en esa
misma pantalla para que lo revises; también puedes tocar **Sincronizar ahora**.

---

## Administración (oficina)

- **Usuarios:** crea cuentas con su rol y contraseña inicial; desactiva a quien ya no trabaje en la
  empresa (no se borra, para conservar el historial).
- **Tipos de movimiento:** menú **Tipos de movimiento** (solo admin). Crea los tuyos con nombre,
  código (minúsculas y guion bajo, no se cambia después), descripción, los estados desde los que
  aplica, el estado en que queda el activo (o _Sin cambio_) y si exige proyecto, responsable o foto.
  Ejemplo: _Cuarentena_, desde disponible/dañado → mantenimiento, exige foto. Los del sistema se ven
  en la lista pero no se editan. Para retirar uno, **Desactívalo**: deja de ofrecerse pero el
  historial conserva su nombre. Cada alta o edición queda en la bitácora. La app del celular recibe
  los tipos nuevos al sincronizar (abre la app con señal) y los guarda para usarlos sin conexión.
- **Proyectos:** crea cada obra con su código (p. ej. `OBR-014`) y desactívala al cerrarla.
- **Alertas:** activos sin devolver en la fecha pactada, en uso prolongado o mucho tiempo en
  mantenimiento. Revísalas a diario.
- **Reportes:** en **Inventario** y en la ficha de cada activo hay botones **Excel** y **PDF**.
- **Auditoría:** menú **Auditoría**. Lista cada operación con fecha (hora Colombia), usuario, rol,
  acción y entidad. Despliega _campos cambiados_ para ver el antes → después. Filtra por acción
  (p. ej. _Importó activo_) o por entidad. Las contraseñas nunca aparecen en la bitácora.

## Problemas frecuentes

| Problema                              | Solución                                                                           |
| ------------------------------------- | ---------------------------------------------------------------------------------- |
| «Movimiento no permitido»             | El estado actual no lo admite (p. ej. devolver algo que ya está en bodega).        |
| «Exige al menos una foto»             | El tipo (p. ej. reporte de daño) pide evidencia: agrega una foto antes de guardar. |
| No aparece un tipo nuevo en la app    | Abre la app con señal para que descargue los tipos y vuelve a escanear.            |
| La importación dice «Faltan columnas» | Usa la plantilla oficial; no cambies los encabezados de la fila 1.                 |
| «Ya existe un activo con el serial …» | Ese equipo ya está registrado. Búscalo en Inventario antes de crearlo.             |
| La sesión se cerró sola               | El token vence a las 12 h. Vuelve a iniciar sesión.                                |
| La app no sincroniza                  | Revisa la señal; abre **Movimientos sin enviar** para ver el estado de cada uno.   |
