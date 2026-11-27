import '../../../../core/error/failure.dart';
import '../../domain/entities/pending_movement.dart';
import '../../domain/repositories/movement_repository.dart';
import '../datasources/movement_remote_data_source.dart';
import '../datasources/pending_movements_local_data_source.dart';

class MovementRepositoryImpl implements MovementRepository {
  const MovementRepositoryImpl({required this._remote, required this._local});

  final MovementRemoteDataSource _remote;
  final PendingMovementsLocalDataSource _local;

  @override
  Future<SubmitOutcome> submit(PendingMovement movement) async {
    // Si ya hay cola, se respeta el orden: el nuevo movimiento va detrás.
    if (_local.all().any((m) => m.status == PendingStatus.pending)) {
      await _local.save(movement);
      return SubmitOutcome.queued;
    }
    try {
      await _remote.register(movement);
      return SubmitOutcome.synced;
    } on NetworkFailure {
      await _local.save(movement);
      return SubmitOutcome.queued;
    }
  }

  @override
  List<PendingMovement> queue() => _local.all();

  @override
  Future<SyncReport> syncPending() async {
    final pending = _local.all().where((m) => m.status == PendingStatus.pending).toList();
    if (pending.isEmpty) return SyncReport(remaining: _local.all().length);

    final List<SyncItemResult> results;
    try {
      results = await _remote.sync(pending);
    } on NetworkFailure {
      return SyncReport(remaining: pending.length);
    }

    var applied = 0;
    var rejected = 0;
    final byId = {for (final m in pending) m.clientId: m};
    for (final result in results) {
      final movement = byId[result.clientId];
      if (movement == null) continue;
      if (result.accepted) {
        applied++;
        await _local.remove(result.clientId);
      } else {
        rejected++;
        await _local.save(movement.rejected(result.message ?? 'Rechazado por el servidor.'));
      }
    }
    return SyncReport(applied: applied, rejected: rejected, remaining: _local.all().length);
  }

  @override
  Future<void> discard(String clientId) => _local.remove(clientId);
}
