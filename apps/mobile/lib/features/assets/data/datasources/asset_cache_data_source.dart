import 'dart:convert';

import '../../../../core/storage/key_value_store.dart';
import '../../domain/entities/asset.dart';
import '../models/asset_model.dart';

/// Copia local de los activos consultados, indexada por código, para escanear sin señal.
class AssetCacheDataSource {
  const AssetCacheDataSource(this._store);

  final KeyValueStore _store;

  Asset? byCode(String code) {
    final raw = _store.get(code);
    return raw == null ? null : AssetModel.fromJson(jsonDecode(raw) as Map<String, dynamic>);
  }

  Asset? byId(String id) => all().where((a) => a.id == id).firstOrNull;

  List<Asset> all() =>
      _store.values.map((raw) => AssetModel.fromJson(jsonDecode(raw) as Map<String, dynamic>)).toList();

  Future<void> save(Iterable<Asset> assets) =>
      _store.putAll({for (final a in assets) a.code: jsonEncode(AssetModel.toJson(a))});
}
