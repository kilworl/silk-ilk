import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../../core/di/core_providers.dart';
import '../../data/datasources/asset_cache_data_source.dart';
import '../../data/datasources/asset_remote_data_source.dart';
import '../../data/repositories/asset_repository_impl.dart';
import '../../domain/entities/asset.dart';
import '../../domain/entities/movement_record.dart';
import '../../domain/repositories/asset_repository.dart';
import '../../domain/usecases/asset_usecases.dart';

final assetRepositoryProvider = Provider<AssetRepository>(
  (ref) => AssetRepositoryImpl(
    remote: AssetRemoteDataSource(ref.watch(apiClientProvider)),
    cache: AssetCacheDataSource(ref.watch(assetCacheStoreProvider)),
  ),
);

final getAssetByQrProvider = Provider((ref) => GetAssetByQr(ref.watch(assetRepositoryProvider)));
final getAssetsProvider = Provider((ref) => GetAssets(ref.watch(assetRepositoryProvider)));
final getAssetHistoryProvider = Provider((ref) => GetAssetHistory(ref.watch(assetRepositoryProvider)));

/// Filtro actual del inventario (estado + texto).
class InventoryFilterNotifier extends Notifier<AssetFilter> {
  @override
  AssetFilter build() => const AssetFilter();

  void setStatus(AssetStatus? status) => state = AssetFilter(status: status, search: state.search);
  void setSearch(String search) => state = AssetFilter(status: state.status, search: search);
}

final inventoryFilterProvider = NotifierProvider<InventoryFilterNotifier, AssetFilter>(
  InventoryFilterNotifier.new,
);

final inventoryProvider = FutureProvider.autoDispose<List<Asset>>(
  (ref) => ref.watch(getAssetsProvider).call(ref.watch(inventoryFilterProvider)),
);

final assetProvider = FutureProvider.autoDispose.family<Asset, String>(
  (ref, id) => ref.watch(assetRepositoryProvider).findById(id),
);

final assetHistoryProvider = FutureProvider.autoDispose.family<List<MovementRecord>, String>(
  (ref, id) => ref.watch(getAssetHistoryProvider).call(id),
);
