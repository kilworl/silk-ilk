import '../entities/asset.dart';
import '../entities/movement_record.dart';

class AssetFilter {
  const AssetFilter({this.status, this.search});

  final AssetStatus? status;
  final String? search;
}

abstract interface class AssetRepository {
  /// Resuelve un código escaneado. Sin señal usa la última copia en caché.
  Future<Asset> findByCode(String code);
  Future<Asset> findById(String id);
  Future<List<Asset>> list(AssetFilter filter);
  Future<List<MovementRecord>> history(String assetId);

  /// Guarda localmente el estado proyectado de un activo (tras un movimiento en cola).
  Future<void> saveLocal(Asset asset);
}
