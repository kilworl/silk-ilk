/// Configuración inyectada en compilación:
/// `flutter run --dart-define=SILK_API_URL=http://10.0.2.2:3333/api/v1`
abstract final class AppConfig {
  static const apiBaseUrl = String.fromEnvironment(
    'SILK_API_URL',
    defaultValue: 'http://10.0.2.2:3333/api/v1',
  );

  static const requestTimeout = Duration(seconds: 15);
}
