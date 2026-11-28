# ADR 005 · Riverpod 3 sin generación de código en Flutter

**Contexto.** Se necesita manejo de estado e inyección de dependencias testeable, con poca ceremonia para un MVP.

**Decisión.** `flutter_riverpod` 3 con `Provider`, `Notifier`, `AsyncNotifier` y `FutureProvider.family`, sin
`riverpod_generator` ni `build_runner`. Los almacenes locales se abren en `main()` y se inyectan con
`overrideWithValue`; en pruebas se reemplazan por implementaciones en memoria. Los reintentos automáticos de
Riverpod se desactivan para mostrar los errores de red al usuario.

**Consecuencias.** Compilación más simple y CI más rápida. Si el número de providers crece mucho, se puede
adoptar la generación de código sin cambiar la arquitectura.
