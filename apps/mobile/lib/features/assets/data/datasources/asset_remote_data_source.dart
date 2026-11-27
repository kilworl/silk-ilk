import '../../../../core/network/api_client.dart';
import '../../domain/entities/asset.dart';
import '../../domain/entities/movement_record.dart';
import '../../domain/repositories/asset_repository.dart';
import '../models/asset_model.dart';

class AssetRemoteDataSource {
  const AssetRemoteDataSource(this._api);

  final ApiClient _api;

  Future<Asset> findByCode(String code) async {
    final json = await _api.get('/assets/qr/${Uri.encodeComponent(code)}');
    return AssetModel.fromJson(json['asset'] as Map<String, dynamic>);
  }

  Future<Asset> findById(String id) async {
    final json = await _api.get('/assets/$id');
    return AssetModel.fromJson(json['asset'] as Map<String, dynamic>);
  }

  Future<List<Asset>> list(AssetFilter filter) async {
    final json = await _api.get(
      '/assets',
      query: {
        'limit': 100,
        if (filter.status != null) 'status': filter.status!.apiValue,
        if (filter.search?.trim().isNotEmpty ?? false) 'q': filter.search!.trim(),
      },
    );
    return (json['items'] as List<dynamic>).cast<Map<String, dynamic>>().map(AssetModel.fromJson).toList();
  }

  Future<List<MovementRecord>> history(String assetId) async {
    final json = await _api.get('/assets/$assetId/movements');
    return (json['items'] as List<dynamic>)
        .cast<Map<String, dynamic>>()
        .map(AssetModel.movementFromJson)
        .toList();
  }
}
