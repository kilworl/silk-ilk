import '../entities/pending_movement.dart';

abstract interface class MovementRepository {
  /// Intenta registrar en línea; si no hay señal lo deja en la cola local.
  Future<SubmitOutcome> submit(PendingMovement movement);

  /// Movimientos en cola (pendientes o rechazados por el servidor).
  List<PendingMovement> queue();

  /// Envía la cola en lote. Nunca lanza por falta de señal.
  Future<SyncReport> syncPending();

  Future<void> discard(String clientId);
}
