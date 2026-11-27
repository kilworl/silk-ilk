import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';
import 'package:silk_mobile/core/error/failure.dart';
import 'package:silk_mobile/core/location/location_service.dart';
import 'package:silk_mobile/features/assets/domain/entities/asset.dart';
import 'package:silk_mobile/features/assets/domain/entities/movement_type.dart';
import 'package:silk_mobile/features/movements/domain/entities/pending_movement.dart';
import 'package:silk_mobile/features/movements/domain/usecases/register_movement.dart';

import '../helpers/fakes.dart';

void main() {
  late MockMovementRepository movements;
  late MockAssetRepository assets;
  late RegisterMovement register;
  final now = DateTime.utc(2026, 12, 1, 15);

  setUpAll(() {
    registerFallbackValue(pendingMovement('fallback'));
    registerFallbackValue(availableAsset);
  });

  setUp(() {
    movements = MockMovementRepository();
    assets = MockAssetRepository();
    when(() => assets.saveLocal(any())).thenAnswer((_) async {});
    register = RegisterMovement(
      movements: movements,
      assets: assets,
      location: const FakeLocation(GeoPoint(10.39, -75.51)),
      clock: FixedClock(now),
      ids: SequentialIds(),
    );
  });

  test('salida: arma el movimiento con GPS, hora y clientId y proyecta el activo', () async {
    when(() => movements.submit(any())).thenAnswer((_) async => SubmitOutcome.synced);

    final outcome = await register(
      const RegisterMovementParams(
        asset: availableAsset,
        type: MovementType.salida,
        projectId: 'p1',
        responsibleId: 'u1',
        notes: '  ',
      ),
    );

    expect(outcome, SubmitOutcome.synced);
    final sent = verify(() => movements.submit(captureAny())).captured.single as PendingMovement;
    expect(sent.clientId, 'client-1');
    expect(sent.occurredAt, now);
    expect(sent.latitude, 10.39);
    expect(sent.notes, isNull);

    final projected = verify(() => assets.saveLocal(captureAny())).captured.single as Asset;
    expect(projected.status, AssetStatus.enUso);
    expect(projected.currentProjectId, 'p1');
  });

  test('sin señal devuelve queued (el repositorio decide la cola)', () async {
    when(() => movements.submit(any())).thenAnswer((_) async => SubmitOutcome.queued);
    final outcome = await register(
      const RegisterMovementParams(asset: availableAsset, type: MovementType.envioMantenimiento),
    );
    expect(outcome, SubmitOutcome.queued);
  });

  test('rechaza transiciones inválidas sin tocar el repositorio', () async {
    expect(
      () => register(const RegisterMovementParams(asset: availableAsset, type: MovementType.devolucion)),
      throwsA(isA<BusinessFailure>().having((f) => f.code, 'code', 'INVALID_TRANSITION')),
    );
    verifyNever(() => movements.submit(any()));
  });

  test('salida exige proyecto y responsable', () async {
    expect(
      () => register(
        const RegisterMovementParams(asset: availableAsset, type: MovementType.salida, projectId: 'p1'),
      ),
      throwsA(isA<BusinessFailure>()),
    );
  });
}
