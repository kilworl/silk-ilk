import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';
import 'package:silk_mobile/core/error/failure.dart';
import 'package:silk_mobile/core/storage/key_value_store.dart';
import 'package:silk_mobile/features/movements/data/datasources/movement_remote_data_source.dart';
import 'package:silk_mobile/features/movements/data/datasources/pending_movements_local_data_source.dart';
import 'package:silk_mobile/features/movements/data/repositories/movement_repository_impl.dart';
import 'package:silk_mobile/features/movements/domain/entities/pending_movement.dart';

import '../helpers/fakes.dart';

void main() {
  late MockMovementRemote remote;
  late PendingMovementsLocalDataSource local;
  late MovementRepositoryImpl repository;

  setUpAll(() => registerFallbackValue(pendingMovement('fallback')));

  setUp(() {
    remote = MockMovementRemote();
    local = PendingMovementsLocalDataSource(MemoryKeyValueStore());
    repository = MovementRepositoryImpl(remote: remote, local: local);
  });

  test('con señal registra en línea y no deja nada en cola', () async {
    when(() => remote.register(any())).thenAnswer((_) async {});
    expect(await repository.submit(pendingMovement('a')), SubmitOutcome.synced);
    expect(repository.queue(), isEmpty);
  });

  test('sin señal guarda en la cola persistente', () async {
    when(() => remote.register(any())).thenThrow(const NetworkFailure());
    expect(await repository.submit(pendingMovement('a')), SubmitOutcome.queued);
    expect(repository.queue().single.clientId, 'a');
  });

  test('si ya hay cola, el nuevo movimiento se encola para respetar el orden', () async {
    await local.save(pendingMovement('a'));
    expect(await repository.submit(pendingMovement('b')), SubmitOutcome.queued);
    verifyNever(() => remote.register(any()));
    expect(repository.queue().map((m) => m.clientId), ['a', 'b']);
  });

  test('syncPending elimina aceptados y marca rechazados con el motivo', () async {
    await local.save(pendingMovement('a', at: DateTime.utc(2026, 12, 1, 8)));
    await local.save(pendingMovement('b', at: DateTime.utc(2026, 12, 1, 9)));
    when(() => remote.sync(any())).thenAnswer(
      (_) async => const [
        SyncItemResult(clientId: 'a', accepted: true),
        SyncItemResult(clientId: 'b', accepted: false, message: 'Transición inválida'),
      ],
    );

    final report = await repository.syncPending();

    expect(report.applied, 1);
    expect(report.rejected, 1);
    final left = repository.queue().single;
    expect(left.clientId, 'b');
    expect(left.status, PendingStatus.rejected);
    expect(left.error, 'Transición inválida');
  });

  test('syncPending sin señal conserva la cola intacta', () async {
    await local.save(pendingMovement('a'));
    when(() => remote.sync(any())).thenThrow(const NetworkFailure());
    final report = await repository.syncPending();
    expect(report.remaining, 1);
    expect(repository.queue().single.status, PendingStatus.pending);
  });
}
