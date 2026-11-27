import '../../../../core/error/failure.dart';
import '../../domain/entities/asset.dart';
import '../../domain/entities/movement_record.dart';
import '../../domain/repositories/asset_repository.dart';
import '../datasources/asset_cache_data_source.dart';
import '../datasources/asset_remote_data_source.dart';

/// Estrategia network-first con respaldo en caché local.
class AssetRepositoryImpl implements AssetRepository {
  const AssetRepositoryImpl({required this._remote, required this._cache});

  final AssetRemoteDataSource _remote;
  final AssetCacheDataSource _cache;

  @override
  Future<Asset> findByCode(String code) =>
      _networkFirst(() => _remote.findByCode(code), () => _cache.byCode(code));

  @override
  Future<Asset> findById(String id) => _networkFirst(() => _remote.findById(id), () => _cache.byId(id));

  @override
  Future<List<Asset>> list(AssetFilter filter) async {
    try {
      final assets = await _remote.list(filter);
      await _cache.save(assets);
      return assets;
    } on NetworkFailure {
      final term = filter.search?.trim().toLowerCase() ?? '';
      return _cache
          .all()
          .where((a) => filter.status == null || a.status == filter.status)
          .where((a) => term.isEmpty || '${a.code} ${a.name} ${a.brand ?? ''}'.toLowerCase().contains(term))
          .toList();
    }
  }

  @override
  Future<List<MovementRecord>> history(String assetId) => _remote.history(assetId);

  @override
  Future<void> saveLocal(Asset asset) => _cache.save([asset]);

  Future<Asset> _networkFirst(Future<Asset> Function() remote, Asset? Function() cached) async {
    try {
      final asset = await remote();
      await _cache.save([asset]);
      return asset;
    } on NetworkFailure {
      final asset = cached();
      if (asset == null) {
        throw const NetworkFailure('Sin señal y este activo no está guardado en el celular.');
      }
      return asset;
    }
  }
}
