# SILK · App móvil (Flutter)

App de campo para escanear etiquetas QR y registrar salidas, traslados, devoluciones y mantenimientos de
herramientas, equipos y andamios, **con o sin señal**.

## Stack

- Flutter 3.50 · Dart 3.14 · Material (`material_ui`)
- **Riverpod 3** (sin generación de código) para estado e inyección de dependencias
- **go_router** con redirección por sesión
- **mobile_scanner** para QR, **geolocator** para GPS
- **Hive CE** para caché y cola offline · **Dio** para HTTP · **flutter_secure_storage** para el token

## Estructura (Clean Architecture por feature)

```
lib/
├── core/            # config, errores (Failure), red, almacenamiento, router, tema, DI
└── features/
    ├── auth/        # login y sesión persistente (abre sin señal)
    ├── assets/      # inventario, ficha, escáner QR, máquina de estados
    ├── catalog/     # proyectos y responsables (con caché offline)
    └── movements/   # registro de movimientos, cola offline y sincronización
        ├── domain/        # entidades, contratos de repositorio, casos de uso (Dart puro)
        ├── data/          # modelos JSON, data sources (API / Hive), repositorios
        └── presentation/  # providers/controllers de Riverpod, páginas y widgets
```

Regla de dependencias: `presentation → domain ← data`. El dominio no importa Flutter, Dio ni Hive.

## Ejecutar

```bash
flutter pub get
# Emulador Android (10.0.2.2 = localhost del PC)
flutter run --dart-define=SILK_API_URL=http://10.0.2.2:3333/api/v1
# Celular físico en la misma red
flutter run --dart-define=SILK_API_URL=http://<IP-de-tu-PC>:3333/api/v1
```

## Calidad

```bash
flutter analyze
flutter test
```

## Flujo offline

1. Al escanear, el activo se resuelve contra la API; sin señal se usa la última copia local.
2. Al guardar un movimiento sin señal, queda en la cola persistente (Hive) con un `clientId` UUID.
3. Cuando vuelve la conexión, `SyncController` envía la cola en lote a `POST /movements/sync`.
4. El servidor es idempotente por `clientId`: reintentar nunca duplica movimientos. Los rechazados
   (p. ej. conflicto con un movimiento posterior) quedan visibles para revisión en la pantalla de cola.
