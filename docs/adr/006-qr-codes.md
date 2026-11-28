# ADR 006 · Contenido del QR y códigos de activo

**Contexto.** Las etiquetas se imprimen una vez y deben durar años; su contenido no puede depender de URLs
de despliegue ni exponer IDs internos.

**Decisión.** Cada activo tiene un código legible `PREFIJO-NNNNNN` (`HER`, `EQP`, `AND`, `COM`), generado con
una secuencia atómica por tipo en Postgres. El QR codifica `silk://asset/<código>`. Los clientes aceptan
también el código plano (entrada manual si la etiqueta está dañada). El identificador queda preparado para
sumar NFC/RFID más adelante.

**Consecuencias.** Reimprimir una etiqueta no cambia el historial. Cambiar de dominio o de servidor no invalida
las etiquetas impresas.
