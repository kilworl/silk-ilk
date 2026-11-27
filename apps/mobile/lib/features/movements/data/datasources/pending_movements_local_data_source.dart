import '../../../../core/storage/key_value_store.dart';
import '../../domain/entities/pending_movement.dart';
import '../models/pending_movement_model.dart';

/// Cola offline persistente (sobrevive a cierres de la app y reinicios del celular).
class PendingMovementsLocalDataSource {
  const PendingMovementsLocalDataSource(this._store);

  final KeyValueStore _store;

  List<PendingMovement> all() =>
      _store.values.map(PendingMovementModel.decode).toList()
        ..sort((a, b) => a.occurredAt.compareTo(b.occurredAt));

  Future<void> save(PendingMovement m) => _store.put(m.clientId, PendingMovementModel.encode(m));

  Future<void> remove(String clientId) => _store.delete(clientId);
}
