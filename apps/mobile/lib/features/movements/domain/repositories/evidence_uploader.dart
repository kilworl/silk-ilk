import '../entities/pending_movement.dart';

/// Sube las fotos locales y devuelve el movimiento con [photoKeys] actualizados.
/// Si no hay señal, lanza [NetworkFailure] y deja las rutas locales intactas.
abstract interface class EvidenceUploader {
  Future<PendingMovement> uploadPending(PendingMovement movement);
}
