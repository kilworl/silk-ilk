/// Errores esperados de la app. Las capas superiores solo conocen [Failure],
/// nunca excepciones de Dio, Hive u otras librerías.
sealed class Failure implements Exception {
  const Failure(this.message);

  final String message;

  @override
  String toString() => message;
}

/// Sin señal o servidor inalcanzable: el movimiento puede ir a la cola offline.
final class NetworkFailure extends Failure {
  const NetworkFailure([super.message = 'Sin conexión con el servidor.']);
}

final class UnauthorizedFailure extends Failure {
  const UnauthorizedFailure([super.message = 'Tu sesión expiró. Ingresa de nuevo.']);
}

final class NotFoundFailure extends Failure {
  const NotFoundFailure([super.message = 'No se encontró el recurso.']);
}

/// Regla de negocio violada (transición inválida, datos incompletos, conflicto…).
final class BusinessFailure extends Failure {
  const BusinessFailure(super.message, {this.code = 'VALIDATION_ERROR'});

  final String code;
}

final class UnexpectedFailure extends Failure {
  const UnexpectedFailure([super.message = 'Ocurrió un error inesperado.']);
}

final _technicalJargonPattern = RegExp(
  r'DioException|SocketException|FormatException|TimeoutException|ClientException|'
  r'TypeError|StateError|RangeError|Exception:|HTTP_\d+|status code|\bnull\b|'
  r'\bUUID\b|\bendpoint\b|\bpayload\b|XMLHttpRequest|Failed host lookup|'
  r'Connection refused|HandshakeException|Error del servidor \(\d+\)',
  caseSensitive: false,
);

final _networkErrorPattern = RegExp(
  r'SocketException|Failed host lookup|Connection refused|Connection reset|'
  r'Connection timed out|TimeoutException|network is unreachable|sin conexión|sin señal',
  caseSensitive: false,
);

/// Convierte cualquier error técnico en un mensaje claro en español cotidiano.
/// Nunca expone excepciones de red, códigos HTTP, UUIDs ni mensajes en inglés.
String humanizeError(
  Object error, {
  String fallback = 'Algo no salió como esperábamos. Intenta de nuevo en unos segundos.',
}) {
  if (error is NetworkFailure) {
    return 'Sin señal o internet. Revisa tu conexión e intenta de nuevo.';
  }
  if (error is UnauthorizedFailure) {
    final msg = error.message.trim();
    if (msg.isNotEmpty && !_technicalJargonPattern.hasMatch(msg)) return msg;
    return 'Revisa tu correo y contraseña, o vuelve a iniciar sesión.';
  }
  if (error is NotFoundFailure) {
    final msg = error.message.trim();
    if (msg.isNotEmpty && !_technicalJargonPattern.hasMatch(msg)) return msg;
    return 'No encontramos esa herramienta o registro.';
  }
  if (error is BusinessFailure) {
    final msg = error.message.trim();
    if (msg.isNotEmpty && !_technicalJargonPattern.hasMatch(msg)) return msg;
    return 'Revisa los datos ingresados e intenta de nuevo.';
  }
  if (error is Failure) {
    final msg = error.message.trim();
    if (msg.isNotEmpty && !_technicalJargonPattern.hasMatch(msg)) return msg;
    return fallback;
  }
  final raw = error.toString();
  if (_networkErrorPattern.hasMatch(raw)) {
    return 'Sin señal o internet. Revisa tu conexión e intenta de nuevo.';
  }
  return fallback;
}
