import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../../core/di/core_providers.dart';
import '../../../assets/presentation/controllers/asset_providers.dart';
import '../../data/datasources/evidence_uploader_impl.dart';
import '../../data/datasources/movement_remote_data_source.dart';
import '../../data/datasources/pending_movements_local_data_source.dart';
import '../../data/repositories/movement_repository_impl.dart';
import '../../domain/entities/pending_movement.dart';
import '../../domain/repositories/movement_repository.dart';
import '../../domain/usecases/register_movement.dart';
import '../../domain/usecases/sync_pending_movements.dart';

final movementRepositoryProvider = Provider<MovementRepository>(
  (ref) => MovementRepositoryImpl(
    remote: HttpMovementRemoteDataSource(ref.watch(apiClientProvider)),
    local: PendingMovementsLocalDataSource(ref.watch(pendingMovementsStoreProvider)),
    uploader: HttpEvidenceUploader(ref.watch(apiClientProvider)),
  ),
);

final registerMovementProvider = Provider(
  (ref) => RegisterMovement(
    movements: ref.watch(movementRepositoryProvider),
    assets: ref.watch(assetRepositoryProvider),
    location: ref.watch(locationServiceProvider),
    clock: ref.watch(clockProvider),
    ids: ref.watch(idGeneratorProvider),
  ),
);

final syncPendingProvider = Provider((ref) => SyncPendingMovements(ref.watch(movementRepositoryProvider)));

class SyncState {
  const SyncState({this.queue = const [], this.syncing = false, this.lastReport});

  final List<PendingMovement> queue;
  final bool syncing;
  final SyncReport? lastReport;

  int get pendingCount => queue.where((m) => m.status == PendingStatus.pending).length;
  int get rejectedCount => queue.where((m) => m.status == PendingStatus.rejected).length;
}

/// Mantiene la cola offline y la sincroniza automáticamente al recuperar señal.
class SyncController extends Notifier<SyncState> {
  @override
  SyncState build() {
    ref.listen(onlineStatusProvider, (_, next) {
      if (next.value ?? false) unawaited(sync());
    });
    return SyncState(queue: ref.read(movementRepositoryProvider).queue());
  }

  void refresh() =>
      state = SyncState(queue: ref.read(movementRepositoryProvider).queue(), lastReport: state.lastReport);

  Future<SyncReport?> sync() async {
    if (state.syncing) return null;
    state = SyncState(queue: state.queue, syncing: true, lastReport: state.lastReport);
    final report = await ref.read(syncPendingProvider).call();
    state = SyncState(queue: ref.read(movementRepositoryProvider).queue(), lastReport: report);
    if (report.applied > 0) ref.invalidate(inventoryProvider);
    return report;
  }

  Future<void> discard(String clientId) async {
    await ref.read(movementRepositoryProvider).discard(clientId);
    refresh();
  }
}

final syncControllerProvider = NotifierProvider<SyncController, SyncState>(SyncController.new);
