# Plan A — Blueprint Técnico y Ejecutivo: Fase 1 SILK para ILK Ingeniería S.A.S.

**Versión:** 1.0  
**Alcance:** Evolución de la plataforma SILK a operación multitenant y despliegue de los 6 módulos operativos de Fase 1  
**Empresas objetivo:** ILK Ingeniería S.A.S. (tenant inicial) y nueva empresa CC (segundo tenant)  
**Zona operativa prioritaria:** Corredor Industrial de Mamonal, Cartagena de Indias

---

## 1. Contexto Ejecutivo y Problemática Operativa

**ILK Ingeniería S.A.S.** ejecuta simultáneamente entre **9 y 10 frentes de obra activos** en la zona industrial de **Mamonal** (incluyendo plantas y clientes de alta exigencia técnica y de seguridad industrial como **Yara**, **Ecopetrol**, **Lamitech** y **Artelcol**).

### 1.1 Realidad Operativa Actual

- **Contenedores de obra por frente:** Cada proyecto mantiene uno o más contenedores en planta que operan como micro-bodegas autónomas de herramientas, consumibles, materiales y equipos alquilados.
- **Almacenista por proyecto:** Cada frente cuenta con un almacenista responsable de custodiar herramientas, recibir entregas directas de proveedores, controlar el menudeo diario y rendir cuentas ante la bodega central y la interventoría del cliente.
- **Fricción logística en Mamonal:** Los tiempos de acceso a porterías industriales, despachos urgentes desde bodega central y entregas de terceros generan cuellos de botella y tiempos muertos en cuadrillas si no se gobiernan con SLA claros y visibilidad en ruta.
- **Expansión corporativa (Empresa CC):** La entrada en operación de una nueva razón social (**CC**) exige que SILK nazca preparada como plataforma **multitenant**, garantizando aislamiento estricto de inventarios, presupuestos, contratos, usuarios y reportes entre ILK, CC y futuras compañías del grupo.

### 1.2 Objetivos Estratégicos de Fase 1

1. **Eliminar fugas y sobrecostos evitables** en alquileres de equipos/andamios/montacargas, compras de menudeo y materiales vencidos o duplicados entre frentes.
2. **Estandarizar la trazabilidad documental** (fotos, firmas electrónicas, OCR de remisiones y expediente de obra) para superar auditorías e interventorías sin reprocesos manuales.
3. **Asegurar continuidad operativa en Mamonal** con SLA logístico de urgencias `<= 60 minutos`, disciplina de programación semanal `Jueves -> Lunes` y seguimiento GPS web para conductores externos sin obligarlos a instalar aplicaciones.
4. **Dar visibilidad ejecutiva en tiempo real** sobre la triple restricción de cada frente: **Avance físico, Tiempo y Costo**.

---

## 2. Arquitectura Multitenant y Modelo de Seguridad (RBAC)

### 2.1 Estrategia Multitenant (`tenant_id`)

SILK adopta un modelo de **base de datos compartida con aislamiento lógico estricto por `tenant_id`** sobre PostgreSQL + Drizzle ORM:

- **Tabla raíz `tenants`:** Almacena `id` (UUID), `slug` (`ilk`, `cc`), `legal_name`, `tax_id` (NIT), configuración operativa (SLA por defecto, zona horaria `America/Bogota`, umbrales de alerta) y estado.
- **Columna `tenant_id` obligatoria:** Toda tabla operativa de Fase 1 (`projects`, `containers`, `rentals`, `direct_purchases`, `material_lots`, `deliveries`, `ocr_documents`, `project_dossiers`, `project_projections`, `audit_logs`) incluye `tenant_id UUID NOT NULL REFERENCES tenants(id)`.
- **Índices compuestos:** Todas las claves de consulta e índices únicos se definen con `tenant_id` como prefijo, por ejemplo `(tenant_id, project_id, status)` o `(tenant_id, code)`.
- **Aislamiento en capa de aplicación y base de datos:**
  - El middleware de autenticación resuelve el `tenant_id` desde el JWT firmado (nunca desde el cuerpo de la petición para usuarios regulares).
  - Los repositorios de dominio requieren `TenantContext` explícito en todas las consultas y mutaciones.
  - Preparación para **PostgreSQL Row-Level Security (RLS)** mediante `SET LOCAL app.current_tenant_id = ...` por transacción como segunda línea de defensa.
- **Almacenamiento de archivos (S3/R2/MinIO):** Prefijo jerárquico obligatorio `tenants/{tenant_id}/{module}/{entity_id}/{filename}` con URLs prefirmadas de corta duración.

### 2.2 Roles y Matriz de Permisos (RBAC)

Los permisos combinan **rol funcional** + **alcance de proyectos asignados** (`user_project_scopes`), permitiendo que un almacenista vea únicamente su(s) frente(s) mientras dirección o compras operan transversalmente dentro de su tenant.

| Rol                 | Alcance típico                        | Alquileres                                 | Compras directas / Menudeo          | Materiales y Sobrantes               | Logística Mamonal                                | Informes / OCR                       | Expediente y Proyección                 |
| :------------------ | :------------------------------------ | :----------------------------------------- | :---------------------------------- | :----------------------------------- | :----------------------------------------------- | :----------------------------------- | :-------------------------------------- |
| **`admin`**         | Todo el tenant (ILK o CC)             | CRUD + Aprobar topes                       | CRUD + Auditoría                    | CRUD + Políticas                     | CRUD + Configurar SLA                            | CRUD + Exportar                      | CRUD + Línea base                       |
| **`compras`**       | Transversal del tenant                | CRUD tarifas y proveedores                 | CRUD + Validación OCR               | Lectura + Reposición                 | Programar despachos                              | Lectura + OCR facturas               | Lectura + Costos                        |
| **`almacenista`**   | Su(s) frente(s) / contenedor          | Registrar entrada/salida y horas           | Recibir, checklist, foto y firma    | CRUD lotes, FEFO y sobrantes         | Solicitar y confirmar entrega (POD)              | Generar informe de herramientas      | Subir actas de almacén                  |
| **`bodega`**        | Bodega central del tenant             | Despacho/retorno equipos                   | Lectura                             | Transferencias y recepción sobrantes | Alistamiento, ruteo `Jue->Lun`, generar link GPS | Lectura                              | Lectura                                 |
| **`campo`**         | Su(s) frente(s)                       | Reportar uso diario / novedades            | Solicitar menudeo y firmar recibido | Solicitar consumo                    | Solicitar urgencias SLA 60m                      | Lectura                              | Reportar avance físico                  |
| **`interventoria`** | Proyecto(s) asignados                 | Lectura + Validar horas                    | Lectura de evidencias               | Lectura de certificados y lotes      | Lectura de cumplimientos                         | Lectura + Descarga informes firmados | Lectura + Aprobación de actas           |
| **`cliente`**       | Sus contratos (Yara, Ecopetrol, etc.) | Resumen sin costos internos (configurable) | No visible (o solo entregables)     | Certificados de calidad              | Estado de entregas críticas                      | Informes aprobados                   | Expediente compartido + Curva de avance |

---

## 3. Diseño Detallado de los 6 Módulos de Fase 1

### Módulo 1: Alquileres de Andamios, Equipos y Montacargas

**Problema que resuelve:** Equipos alquilados (montacargas, manlifts, plantas eléctricas, andamios certificados, compresores) permanecen en obra más tiempo del necesario o facturan por debajo de las horas mínimas pactadas sin que gerencia lo detecte a tiempo.

- **Entidades clave:**
  - `rental_orders`: `id`, `tenant_id`, `project_id`, `supplier_name`, `equipment_category` (`scaffolding` | `forklift` | `heavy_equipment` | `lifting` | `other`), `description`, `serial_or_tag`, `hourly_rate`, `daily_rate`, `min_hours` (horas mínimas facturables), `max_hours` (tope presupuestado), `accumulated_hours`, `start_at`, `expected_return_at`, `actual_return_at`, `status` (`active` | `paused` | `returned` | `disputed`).
  - `rental_usage_logs`: registro diario/turno de horas efectivas trabajadas vs. horas en stand-by, horómetro y foto de evidencia.
  - `rental_alerts`: alertas persistidas y enviadas por notificación/correo.
- **Reglas de negocio y motor de sobrecosto:**
  - **Cálculo de costo proyectado:** `billable_hours = max(accumulated_hours, min_hours)` por período pactado; `estimated_cost = billable_hours * hourly_rate`.
  - **Alerta temprana (Amarilla):** Al alcanzar `>= 80%` de `max_hours` o faltar `<= 48h` para `expected_return_at`.
  - **Alerta de sobrecosto (Roja):** Al superar `max_hours` (`accumulated_hours > max_hours`) o exceder `expected_return_at` sin devolución registrada.
  - **Alerta de subutilización:** Si un equipo acumula `< 50%` de sus `min_hours` a mitad del período, alertar a `compras` y `admin` para evaluar devolución anticipada o reasignación a otro frente en Mamonal.
- **Cierre de alquiler:** Requiere foto de devolución, remisión de retiro del proveedor y verificación del almacenista para detener la causación de horas.

---

### Módulo 2: Compras Directas al Frente + Checklist de Menudeo + Foto y Firma Electrónica

**Problema que resuelve:** Las compras urgentes entregadas directamente en planta (ferretería, consumibles, tornillería, discos, electrodos, EPP) suelen perder trazabilidad documental entre la compra, la recepción en contenedor y el cobro del proveedor.

- **Entidades clave:**
  - `direct_purchases`: `id`, `tenant_id`, `project_id`, `container_id`, `supplier_name`, `supplier_tax_id`, `invoice_or_remission_number`, `total_amount`, `purchased_by`, `received_by`, `status` (`ordered` | `partial_received` | `received` | `verified_by_purchasing` | `rejected`), `received_at`.
  - `direct_purchase_items` (Checklist de menudeo): `id`, `purchase_id`, `item_name`, `category` (`menudeo` | `epp` | `consumible` | `repuesto`), `unit`, `qty_ordered`, `qty_received`, `condition` (`ok` | `damaged` | `incomplete`), `checked` (boolean), `notes`.
  - `receipt_evidences`: `photo_remission_key`, `photo_goods_key`, `signature_svg_or_png_key`, `signer_name`, `signer_role`, `signed_at`, `geo_lat`, `geo_lng`, `sha256_hash`.
- **Flujo operativo:**
  1. `compras` o `campo` (con tope autorizado) crea la orden de compra directa al frente.
  2. Al llegar el proveedor al contenedor, el `almacenista` abre el **checklist de menudeo** desde móvil/web y marca ítem por ítem la cantidad real recibida.
  3. El sistema exige **mínimo 1 foto de la remisión/factura**, **1 foto del material** y **firma electrónica táctil** del receptor (y opcionalmente del entregador).
  4. Al confirmar, se genera un hash de integridad y se notifica a `compras` para conciliación contable y alimenta automáticamente el costo real del frente.

---

### Módulo 3: Materiales de Obra y Sobrantes con Fecha de Fabricación y Vencimiento

**Problema que resuelve:** Pérdida económica y riesgos de rechazo por interventoría al usar pinturas industriales, epóxicos, sellantes, químicos o soldaduras vencidas, sumado a la recompra de materiales que ya existen como sobrantes en otro frente de Mamonal.

- **Entidades clave:**
  - `material_lots`: `id`, `tenant_id`, `project_id`, `container_id`, `sku`, `name`, `brand`, `batch_number` (lote), `unit`, `qty_initial`, `qty_available`, `manufacture_date` (fecha de fabricación), `expiration_date` (fecha de vencimiento), `quality_cert_url`, `is_surplus` (booleano de sobrante disponible), `status` (`available` | `expiring_soon` | `expired` | `quarantine` | `consumed` | `transferred`).
  - `material_movements`: entradas, consumos en frente, declaraciones de sobrante y transferencias inter-frente o retorno a bodega central.
- **Reglas de negocio:**
  - **Control FEFO (First Expired, First Out):** Al despachar o consumir un material por SKU, el sistema sugiere primero el lote vigente más próximo a vencer.
  - **Bloqueo por vencimiento:** Ningún lote con `expiration_date < CURRENT_DATE` puede ser despachado a obra (pasa automáticamente a estado `expired` / cuarentena y genera alerta a `almacenista` e `interventoria`).
  - **Semáforo de caducidad:**
    - Verde: `> 60 días` para vencer.
    - Amarillo: `31 a 60 días` (alerta preventiva).
    - Naranja: `1 a 30 días` (prioridad de consumo o reubicación entre frentes).
    - Rojo: vencido (`<= 0 días`).
  - **Bolsa interna de sobrantes:** Al finalizar una actividad o frente, el almacenista marca los saldos como `is_surplus = true`; `compras` y `bodega` visualizan estos sobrantes antes de aprobar nuevas compras del mismo SKU dentro del mismo tenant.

---

### Módulo 4: Logística Mamonal (`SLA <= 60 min`, Ventana `Jueves -> Lunes` y Tracking GPS Web)

**Problema que resuelve:** Paradas de cuadrilla por falta de materiales urgentes, caos de solicitudes de último minuto los lunes por la mañana y falta de visibilidad sobre vehículos de proveedores o transportadores externos que no usan la app corporativa.

- **Reglas operativas de Mamonal:**
  1. **Despachos urgentes (`SLA <= 60 minutos`):**
     - Cronómetro automático desde `requested_at` hasta `delivered_at` (con sub-métricas: tiempo de alistamiento en bodega, tiempo de tránsito en Mamonal y tiempo de espera en portería de planta).
     - Alertas de riesgo de incumplimiento a los **35 min** (amarillo) y **50 min** (naranja), y registro obligatorio de causa raíz si supera **60 min** (ej. congestión Mamonal, demora portería Ecopetrol/Yara, falla vehículo).
  2. **Ventana semanal `Jueves -> Lunes`:**
     - **Jueves (corte configurable, ej. 16:00):** Cierre de requisiciones programadas de los 9-10 frentes para la semana siguiente.
     - **Viernes / Sábado:** Consolidación de compras, alistamiento en bodega central y armado de rutas por corredor Mamonal.
     - **Lunes (06:00 - 10:00):** Despacho consolidado a contenedores; las solicitudes ingresadas fuera de ventana quedan marcadas como `out_of_window` para análisis gerencial de disciplina operativa.
  3. **Enlace Web de Tracking GPS para Conductores Externos y Proveedores:**
     - Al crear un despacho con transportador externo, `bodega` o `compras` genera un **enlace web único con token firmado** (ej. `https://app.silk.../track/{token}`), enviándolo por WhatsApp o SMS.
     - **Cero fricción (sin descargar app):** El conductor abre el link en Chrome/Safari, acepta permiso de ubicación (`Geolocation API`) y presiona _"Iniciar viaje"_.
     - **Telemetría e hitos:** Envía pings de latitud/longitud cada 15–30 segundos (con reconexión y buffer offline en memoria), actualiza ETA hacia el frente destino y permite marcar estados (`en_ruta`, `en_porteria`, `entregado`) más foto de entrega y firma del almacenista.
     - **Seguridad y privacidad:** El token expira automáticamente al confirmar entrega o tras 24h; el conductor solo ve los datos mínimos del viaje asignado.

---

### Módulo 5: Informes de Herramientas e Interventoría + OCR Open-Source

**Problema que resuelve:** Horas semanales perdidas transcribiendo facturas/remisiones a mano y consolidando hojas de cálculo dispersas para responder a auditorías de interventoría en plantas como Ecopetrol o Yara.

- **Informes de Herramientas e Interventoría:**
  - **Informe de Herramientas por Frente/Contenedor:** Inventario activo, herramientas asignadas por trabajador, estado físico, certificados de calibración/inspección vigentes, préstamos, novedades y pérdidas.
  - **Paquete de Interventoría:** Exportación en **PDF institucional** (con logo del tenant ILK o CC, consecutivo, rango de fechas, tabla de evidencias fotográficas y bloque de firmas) y **Excel/CSV** estructurado.
  - **Trazabilidad:** Cada informe emitido guarda un snapshot inmutable (`report_snapshots`) con fecha, usuario generador y hash.
- **Arquitectura de OCR Open-Source (`Tesseract.js` + `PaddleOCR`):**
  - **Nivel 1 — Tesseract.js (rápido y embebido):** Ejecución directa en worker Node.js (o previsualización en cliente) con paquete de idioma español (`spa`) para remisiones digitales, etiquetas y documentos limpios. Cero infraestructura adicional.
  - **Nivel 2 — PaddleOCR (alta precisión para obra):** Contenedor Docker opcional (Python + FastAPI + PaddleOCR PP-OCRv4) invocado de forma asíncrona por la API cuando el documento tiene baja confianza (`confidence < 0.78`), fotos inclinadas, sellos húmedos, recibos térmicos o tablas complejas de facturas.
  - **Pipeline de procesamiento:**
    1. Carga de imagen/PDF → preprocesamiento (deskew, contraste, binarización).
    2. Extracción OCR → parser de reglas/regex para campos clave (`NIT`, `proveedor`, `número de documento`, `fecha`, `líneas de ítems`, `subtotal/total`).
    3. **Validación asistida (Human-in-the-Loop):** La UI presenta el documento a la izquierda y los campos prellenados con indicador de confianza a la derecha para que `compras` o `almacenista` apruebe o corrija en segundos antes de persistir en Compras Directas o Materiales.

---

### Módulo 6: Expediente Documental y Proyección de Obra

**Problema que resuelve:** Documentos contractuales dispersos en correos y carpetas locales, y falta de una vista consolidada que relacione el avance físico reportado en campo con el tiempo transcurrido y el costo real acumulado.

- **Expediente Documental de Obra (`project_dossiers`):**
  - Estructura estándar por frente/contrato con control de versiones (`v1`, `v2`...) y metadatos obligatorios:
    1. **Cotización y Oferta Técnica/Económica** (línea base de presupuesto y alcance).
    2. **Contrato / Orden de Servicio** y otrosíes (fechas contractuales, valor total, pólizas).
    3. **Actas** (acta de inicio, actas parciales de avance/cobro, suspensiones, reinicios, entrega final y liquidación).
    4. **Minutas de Reuniones** (comités de obra, acuerdos con interventoría/cliente, compromisos con responsable y fecha).
    5. **Anexos HSE y Calidad** (opcional por frente industrial).
  - Buscador full-text por metadatos, alertas de vencimiento de pólizas/contratos y vista filtrada para roles `interventoria` y `cliente`.
- **Proyección de Obra (Avance / Tiempo / Costo):**
  - **Indicadores en tiempo real por frente:**
    - `% Avance Físico Real` vs. `% Avance Programado` (reportado por `campo` y validado en actas).
    - `% Tiempo Transcurrido` vs. plazo contractual (fecha inicio → fecha fin proyectada).
    - `Costo Real Acumulado` (suma automática de **Módulo 1 Alquileres + Módulo 2 Compras Directas + Módulo 3 Materiales consumidos + Módulo 4 Logística** + mano de obra cargada) vs. `Presupuesto Cotizado`.
  - **Índices de desempeño:**
    - Desviación de cronograma ($SV$ / $SPI = \text{Avance Real} / \text{Avance Programado}$).
    - Desviación de costo ($CV$ / $CPI = \text{Valor Ganado} / \text{Costo Real}$) y **Costo Estimado al Cierre (EAC)**.
  - **Semáforo ejecutivo:** Permite a gerencia de ILK y CC identificar en una sola pantalla qué frentes en Mamonal están en riesgo de retraso o sobrecosto antes del cierre mensual.

---

## 4. Cronograma por Sprints (12 Semanas — 6 Sprints)

Cada sprint tiene una duración de **2 semanas** con demo funcional, pruebas automatizadas y validación con usuarios reales de ILK.

| Sprint       | Semanas   | Foco Principal                                                     | Entregables Clave                                                                                                                                                                             |
| :----------- | :-------- | :----------------------------------------------------------------- | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Sprint 1** | Sem 1–2   | **Fundación Multitenant + RBAC + Estabilización CI**               | Esquema `tenants`, `tenant_id` en tablas core y Fase 1, middleware de aislamiento, 7 roles RBAC, alta de tenants `ILK` y `CC`, CI/CD en verde (`web`, `api`, `mobile`).                       |
| **Sprint 2** | Sem 3–4   | **Módulo 1 (Alquileres) + Módulo 2 (Compras Directas y Menudeo)**  | CRUD alquileres con tarifa/hora y min/max, motor de alertas de sobrecosto, flujo móvil/web de compras directas con checklist de menudeo, captura fotográfica y firma electrónica.             |
| **Sprint 3** | Sem 5–6   | **Módulo 3 (Materiales y Sobrantes) + Piloto en 2 frentes**        | Gestión de lotes con fecha fabricación/vencimiento, semáforo FEFO, bolsa de sobrantes inter-frente. Inicio de piloto controlado en 2 frentes (ej. **Yara** y **Ecopetrol**).                  |
| **Sprint 4** | Sem 7–8   | **Módulo 4 (Logística Mamonal + Tracking GPS Web)**                | Tablero de despachos con cronómetro `SLA <= 60 min`, ventana semanal `Jueves -> Lunes`, generador de enlace GPS sin app para externos/proveedores y POD en destino.                           |
| **Sprint 5** | Sem 9–10  | **Módulo 5 (Informes e Interventoría + OCR Open-Source)**          | Informes PDF/Excel de herramientas e interventoría con snapshot, integración `Tesseract.js` + worker `PaddleOCR` con pantalla de validación asistida.                                         |
| **Sprint 6** | Sem 11–12 | **Módulo 6 (Expediente y Proyección) + Rollout Completo ILK + CC** | Repositorio documental versionado, tablero de proyección Avance/Tiempo/Costo (SPI/CPI/EAC), capacitación a almacenistas, despliegue a los 9–10 frentes de ILK y activación del tenant **CC**. |

---

## 5. Criterios de Aceptación

### 5.1 Criterios Técnicos y de Arquitectura

1. **Aislamiento Multitenant verificado:** Pruebas automatizadas confirman que un usuario del tenant `ILK` nunca puede leer, modificar ni descargar archivos del tenant `CC` (y viceversa), incluso manipulando IDs en API.
2. **RBAC estricto:** Cada uno de los 7 roles (`admin`, `compras`, `almacenista`, `bodega`, `campo`, `interventoria`, `cliente`) cuenta con pruebas de autorización positiva y negativa por endpoint y vista.
3. **Calidad de código y CI:** `lint`, `typecheck`, formato (`prettier` y `dart format`) y suites de pruebas unitarias/integración pasan con **0 errores** en cada PR.
4. **Rendimiento en campo:** Las pantallas críticas de almacén (checklist de menudeo, firma, tracking GPS web) operan de forma fluida en conexiones 4G inestables del corredor Mamonal, con compresión de fotos en cliente (`<= 500 KB` por evidencia).

### 5.2 Criterios Funcionales y de Negocio por Módulo

- **Módulo 1 (Alquileres):** El 100% de los equipos alquilados activos registran tarifa/hora y límites min/max; las alertas al 80% y >100% se disparan en menos de 5 minutos tras registrar horas o superar la fecha pactada.
- **Módulo 2 (Compras Directas):** Ninguna recepción de compra directa puede pasar a estado `received` sin checklist de menudeo diligenciado, foto de remisión/material y firma electrónica almacenada.
- **Módulo 3 (Materiales y Sobrantes):** El sistema bloquea el despacho de cualquier lote vencido y genera alertas automáticas a 60/30/15 días; los sobrantes declarados aparecen visibles para `compras` y `bodega` en tiempo real.
- **Módulo 4 (Logística Mamonal):** Medición automática del % de entregas urgentes cumplidas en `<= 60 min`; el enlace web GPS funciona en Android Chrome y iOS Safari sin instalar app y expira automáticamente tras la entrega; la ventana `Jueves -> Lunes` clasifica requisiciones en tiempo vs. fuera de ventana.
- **Módulo 5 (Informes + OCR):** Generación de informe de herramientas/interventoría en `< 10 segundos` en PDF y Excel; el flujo OCR (`Tesseract.js` / `PaddleOCR`) prellena proveedor, fecha, número de remisión y total con revisión humana en `< 15 segundos` por documento.
- **Módulo 6 (Expediente y Proyección):** Cada frente dispone de expediente completo (cotización, contrato, actas, minutas) y tablero actualizado que consolida automáticamente costos de Módulos 1–4 frente al presupuesto y avance físico programado.

---

## 6. Riesgos Clave y Mitigación

| Riesgo                                                        | Impacto | Mitigación                                                                                                                         |
| :------------------------------------------------------------ | :------ | :--------------------------------------------------------------------------------------------------------------------------------- |
| Conectividad intermitente en plantas (Ecopetrol, Yara)        | Alto    | Captura optimizada de fotos ligeras, reintento automático de carga y soporte de cola offline en app móvil y vista web de tracking. |
| Resistencia operativa de conductores externos al tracking GPS | Medio   | Enlace web sin instalación, expiración automática al entregar y requisito pactado con proveedores frecuentes de Mamonal.           |
| Calidad variable de fotos de remisiones para OCR              | Medio   | Preprocesamiento de imagen + fallback automático a `PaddleOCR` + confirmación humana obligatoria antes de contabilizar.            |
| Adopción desigual entre los 9–10 almacenistas                 | Alto    | Piloto de 2 semanas en 2 frentes líderes, plantillas precargadas y acompañamiento en sitio durante el Sprint 6.                    |
