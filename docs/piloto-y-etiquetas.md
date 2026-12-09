# Guía del Piloto, Etiquetas Industriales QR y Encuesta de Satisfacción — SILK Fase 1

Este documento acompaña el despliegue piloto de **SILK Fase 1** en proyectos reales de **ILK Ingeniería S.A.S.** en Cartagena y la Costa Caribe, cubriendo los requisitos operativos del reto: tecnología de etiquetado resistente a obra, medición de impacto antes/después y encuesta de adopción.

---

## 1. Tecnología de etiquetado resistente a condiciones de obra

El entorno industrial del Caribe combina **polvo, salinidad marina, radiación UV, humedad, grasas y golpes mecánicos**. Para equilibrar costo, facilidad de lectura desde cualquier celular y durabilidad, se recomienda un esquema híbrido basado en el **QR generado por SILK** (`/etiquetas`):

| Tipo de activo                                                                    | Material recomendado                                                                                       | Fijación                                                                                                      | Costo aprox. unitario (COP) | Vida útil estimada |
| --------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- | --------------------------- | ------------------ |
| **Herramientas eléctricas y manuales** (taladros, pulidoras, equipos de medición) | **Poliéster industrial 3M (7847 / 7815) o vinilo 3M laminado UV** (impresión térmica con ribbon de resina) | Adhesivo acrílico de alta adherencia en zona protegida de la carcasa (limpiar antes con alcohol isopropílico) | $1.200 – $2.800             | 18 – 36 meses      |
| **Andamios certificados, tableros y equipos pesados**                             | **Placa de aluminio anodizado / acero inoxidable con QR grabado láser** (35 × 35 mm o 40 × 20 mm)          | Remache pop de aluminio, brida metálica o soldadura por puntos en zona sin fricción directa                   | $6.500 – $12.000            | > 5 años           |
| **Consumibles retornables / kits de obra**                                        | **Tag colgante de PVC rígido laminado** con ojal metálico                                                  | Guaya de acero recubierta o precinto industrial                                                               | $2.500 – $4.500             | 12 – 24 meses      |

### Buenas prácticas de codificación en el piloto

- **Código legible humano + QR:** todas las etiquetas impresas desde SILK incluyen el código alfanumérico (`HER-0001`, `AND-0014`, `EQU-0003`) debajo del QR. Si un golpe daña parcialmente el QR, el operario puede escribir los últimos dígitos en el buscador de la app en 3 segundos.
- **Carga inicial sin fricción:** levantar el lote piloto (ej. 50–150 activos prioritarios) usando la plantilla de **Importación Masiva Excel** (`/inventario/importar`), imprimir las etiquetas desde `/etiquetas` y pegarlas en bodega antes del despacho a obra.

---

## 2. Protocolo de medición del piloto (Antes vs. Después)

Para demostrar el retorno operativo del piloto durante 3–4 semanas en 1 o 2 proyectos reales de ILK, registrar esta línea base antes de iniciar y volver a medir al cierre del piloto:

| Indicador                                               | Cómo medirlo ANTES (línea base)                                                     | Cómo medirlo DESPUÉS (con SILK)                                                          | Meta sugerida               |
| ------------------------------------------------------- | ----------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- | --------------------------- |
| **Tiempo para ubicar un activo específico**             | Cronometrar llamadas/WhatsApp entre bodega y supervisores (promedio de 5 búsquedas) | Búsqueda en `/inventario` o escaneo QR en la app móvil                                   | Reducción ≥ 80 % (< 30 seg) |
| **Tiempo de inventario / conciliación semanal de obra** | Horas dedicadas a conteo manual en planillas                                        | Consulta directa filtrada por proyecto + exportación Excel/PDF                           | Reducción ≥ 60 %            |
| **Activos sin responsable o ubicación clara**           | % de herramientas/andamios sin rastro confirmado en el conteo inicial               | % de activos con trazabilidad completa en SILK                                           | < 5 % sin trazabilidad      |
| **Compras o alquileres duplicados / de emergencia**     | Número de eventos registrados en el mes previo por no saber si había disponibilidad | Eventos durante el mes del piloto consultando `Disponibles` antes de comprar/alquilar    | Reducción medible en COP    |
| **Adopción diaria en campo y bodega**                   | N/A                                                                                 | % de movimientos registrados el mismo día (consultable en `/movimientos` y `/auditoria`) | ≥ 85 % de uso diario        |

---

## 3. Encuesta corta de satisfacción del piloto (2 minutos)

Aplicar al finalizar la semana 2 y al cierre del piloto a **bodega, supervisores/personal de campo y cliente** (escala 1 = Muy en desacuerdo · 5 = Muy de acuerdo):

1. **Facilidad de uso:** _Registrar una salida, traslado o devolución con el celular me resulta rápido y sencillo._ `[1] [2] [3] [4] [5]`
2. **Confiabilidad de la información:** _Confío en que la ubicación y responsable que muestra SILK corresponden a la realidad en obra._ `[1] [2] [3] [4] [5]`
3. **Ahorro de tiempo:** _SILK me ahorra tiempo buscando herramientas, andamios o pidiendo reportes._ `[1] [2] [3] [4] [5]`
4. **Funcionamiento en obra:** _El escaneo QR y el modo sin conexión funcionaron bien en las condiciones reales del proyecto._ `[1] [2] [3] [4] [5]`
5. **Pregunta abierta:** _¿Qué ajuste pequeño haría tu trabajo diario aún más fácil en la siguiente versión?_
