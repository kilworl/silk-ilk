import '../entities/pending_movement.dart';
import '../repositories/movement_repository.dart';

class SyncPendingMovements {
  const SyncPendingMovements(this._repository);

  final MovementRepository _repository;

  Future<SyncReport> call() => _repository.syncPending();
}
