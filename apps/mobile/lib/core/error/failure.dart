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
