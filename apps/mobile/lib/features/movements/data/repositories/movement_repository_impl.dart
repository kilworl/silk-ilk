import '../../../../core/error/failure.dart';
import '../../domain/entities/pending_movement.dart';
import '../../domain/repositories/evidence_uploader.dart';
import '../../domain/repositories/movement_repository.dart';
import '../datasources/movement_remote_data_source.dart';
import '../datasources/pending_movements_local_data_source.dart';

class MovementRepositoryImpl implements MovementRepository {
  const MovementRepositoryImpl({required this.remote, required this.local, this.uploader});

  final MovementRemoteDataSource remote;
  final PendingMovementsLocalDataSource local;
  final EvidenceUploader? uploader;

  Future<PendingMovement> _withPhotos(PendingMovement movement) async {
    final photos = uploader;
    if (photos == null || movement.localPhotoPaths.isEmpty) return movement;
    return photos.uploadPending(movement);
  }

  @override
  Future<SubmitOutcome> submit(PendingMovement movement) async {
    // Si ya hay cola, se respeta el orden: el nuevo movimiento va detrás.
    if (local.all().any((m) => m.status == PendingStatus.pending)) {
      await local.save(movement);
      return SubmitOutcome.queued;
    }
    final ready = await _withPhotos(movement);
    if (ready.localPhotoPaths.isNotEmpty) {
      await local.save(ready);
      return SubmitOutcome.queued;
    }
    try {
      await remote.register(ready);
      return SubmitOutcome.synced;
    } on NetworkFailure {
      await local.save(ready);
      return SubmitOutcome.queued;
    }
  }

  @override
  List<PendingMovement> queue() => local.all();

  @override
  Future<SyncReport> syncPending() async {
    final pending = local.all().where((m) => m.status == PendingStatus.pending).toList();
    if (pending.isEmpty) return SyncReport(remaining: local.all().length);

    final prepared = <PendingMovement>[];
    for (final movement in pending) {
      final ready = await _withPhotos(movement);
      await local.save(ready);
      if (ready.localPhotoPaths.isEmpty) prepared.add(ready);
    }
    if (prepared.isEmpty) return SyncReport(remaining: local.all().length);

    final List<SyncItemResult> results;
    try {
      results = await remote.sync(prepared);
    } on NetworkFailure {
      return SyncReport(remaining: local.all().where((m) => m.status == PendingStatus.pending).length);
    }

    var applied = 0;
    var rejected = 0;
    final byId = {for (final m in prepared) m.clientId: m};
    for (final result in results) {
      final movement = byId[result.clientId];
      if (movement == null) continue;
      if (result.accepted) {
        applied++;
        await local.remove(result.clientId);
      } else {
        rejected++;
        await local.save(movement.rejected(result.message ?? 'Rechazado por el servidor.'));
      }
    }
    return SyncReport(applied: applied, rejected: rejected, remaining: local.all().length);
  }

  @override
  Future<void> discard(String clientId) => local.remove(clientId);
}
