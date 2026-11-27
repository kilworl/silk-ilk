import '../../../../core/error/failure.dart';
import '../entities/asset.dart';
import '../entities/asset_qr.dart';
import '../entities/movement_record.dart';
import '../repositories/asset_repository.dart';

class GetAssetByQr {
  const GetAssetByQr(this._repository);

  final AssetRepository _repository;

  Future<Asset> call(String rawQr) {
    final qr = AssetQr.tryParse(rawQr);
    if (qr == null) throw const BusinessFailure('Este QR no pertenece a un activo SILK.');
    return _repository.findByCode(qr.code);
  }
}

class GetAssets {
  const GetAssets(this._repository);

  final AssetRepository _repository;

  Future<List<Asset>> call(AssetFilter filter) => _repository.list(filter);
}

class GetAssetHistory {
  const GetAssetHistory(this._repository);

  final AssetRepository _repository;

  Future<List<MovementRecord>> call(String assetId) => _repository.history(assetId);
}
