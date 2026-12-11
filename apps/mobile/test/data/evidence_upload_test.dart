import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';
import 'package:silk_mobile/core/storage/key_value_store.dart';
import 'package:silk_mobile/features/assets/domain/entities/movement_type.dart';
import 'package:silk_mobile/features/movements/data/datasources/movement_remote_data_source.dart';
import 'package:silk_mobile/features/movements/data/datasources/pending_movements_local_data_source.dart';
import 'package:silk_mobile/features/movements/data/repositories/movement_repository_impl.dart';
import 'package:silk_mobile/features/movements/domain/entities/pending_movement.dart';
import 'package:silk_mobile/features/movements/domain/repositories/evidence_uploader.dart';

import '../helpers/fakes.dart';

class MockUploader extends Mock implements EvidenceUploader {}

void main() {
  late MockMovementRemote remote;
  late PendingMovementsLocalDataSource local;
  late MockUploader uploader;
  late MovementRepositoryImpl repository;

  final withPhotos = PendingMovement(
    clientId: 'a',
    assetId: availableAsset.id,
    assetCode: availableAsset.code,
    type: MovementType.salida,
    occurredAt: DateTime.utc(2026, 12, 1, 10),
    projectId: 'p1',
    responsibleId: 'u1',
    localPhotoPaths: const ['/tmp/one.jpg'],
  );

  setUpAll(() {
    registerFallbackValue(pendingMovement('fallback'));
  });

  setUp(() {
    remote = MockMovementRemote();
    local = PendingMovementsLocalDataSource(MemoryKeyValueStore());
    uploader = MockUploader();
    repository = MovementRepositoryImpl(remote: remote, local: local, uploader: uploader);
  });

  test('sube las fotos y luego registra en línea', () async {
    when(() => uploader.uploadPending(any())).thenAnswer(
      (inv) async => (inv.positionalArguments.first as PendingMovement).copyWith(
        photoKeys: const ['evidence/u/f.jpg'],
        localPhotoPaths: const [],
      ),
    );
    when(() => remote.register(any())).thenAnswer((_) async {});

    expect(await repository.submit(withPhotos), SubmitOutcome.synced);
    expect(repository.queue(), isEmpty);
    final sent = verify(() => remote.register(captureAny())).captured.single as PendingMovement;
    expect(sent.photoKeys, ['evidence/u/f.jpg']);
    expect(sent.localPhotoPaths, isEmpty);
  });

  test('si la subida queda a medias, el movimiento se encola con las claves ya obtenidas', () async {
    when(() => uploader.uploadPending(any())).thenAnswer(
      (inv) async => (inv.positionalArguments.first as PendingMovement).copyWith(
        photoKeys: const ['evidence/u/f.jpg'],
        localPhotoPaths: const ['/tmp/two.jpg'],
      ),
    );

    expect(await repository.submit(withPhotos), SubmitOutcome.queued);
    verifyNever(() => remote.register(any()));
    final queued = repository.queue().single;
    expect(queued.photoKeys, ['evidence/u/f.jpg']);
    expect(queued.localPhotoPaths, ['/tmp/two.jpg']);
  });

  test('al sincronizar termina de subir y envía la cola', () async {
    await local.save(withPhotos);
    when(() => uploader.uploadPending(any())).thenAnswer(
      (inv) async => (inv.positionalArguments.first as PendingMovement).copyWith(
        photoKeys: const ['evidence/u/f.jpg'],
        localPhotoPaths: const [],
      ),
    );
    when(
      () => remote.sync(any()),
    ).thenAnswer((_) async => const [SyncItemResult(clientId: 'a', accepted: true)]);

    final report = await repository.syncPending();
    expect(report.applied, 1);
    expect(repository.queue(), isEmpty);
  });
}
