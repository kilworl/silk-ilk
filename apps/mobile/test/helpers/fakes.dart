import 'package:mocktail/mocktail.dart';
import 'package:silk_mobile/core/location/location_service.dart';
import 'package:silk_mobile/core/utils/clock.dart';
import 'package:silk_mobile/features/assets/domain/entities/asset.dart';
import 'package:silk_mobile/features/assets/domain/entities/movement_type.dart';
import 'package:silk_mobile/features/assets/domain/repositories/asset_repository.dart';
import 'package:silk_mobile/features/movements/data/datasources/movement_remote_data_source.dart';
import 'package:silk_mobile/features/movements/domain/entities/pending_movement.dart';
import 'package:silk_mobile/features/movements/domain/repositories/movement_repository.dart';

class MockMovementRepository extends Mock implements MovementRepository {}

class MockAssetRepository extends Mock implements AssetRepository {}

class MockMovementRemote extends Mock implements MovementRemoteDataSource {}

class FixedClock implements Clock {
  FixedClock(this.value);

  DateTime value;

  @override
  DateTime now() => value;
}

class SequentialIds implements IdGenerator {
  int _n = 0;

  @override
  String next() => 'client-${++_n}';
}

class FakeLocation implements LocationService {
  const FakeLocation([this.point]);

  final GeoPoint? point;

  @override
  Future<GeoPoint?> current() async => point;
}

const availableAsset = Asset(
  id: 'asset-1',
  code: 'AND-000001',
  type: AssetType.andamio,
  name: 'Cuerpo de andamio',
  status: AssetStatus.disponible,
  location: 'Bodega',
);

PendingMovement pendingMovement(String clientId, {DateTime? at}) => PendingMovement(
  clientId: clientId,
  assetId: availableAsset.id,
  assetCode: availableAsset.code,
  type: MovementType.salida,
  occurredAt: at ?? DateTime.utc(2026, 12, 1, 10),
  projectId: 'p1',
  responsibleId: 'u1',
);
