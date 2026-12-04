import 'dart:convert';

import '../../../../core/error/failure.dart';
import '../../../../core/network/api_client.dart';
import '../../../../core/storage/key_value_store.dart';
import '../../../assets/domain/entities/movement_type.dart';
import '../../domain/entities/catalog.dart';
import '../../domain/repositories/catalog_repository.dart';
import '../models/catalog_model.dart';

class CatalogRepositoryImpl implements CatalogRepository {
  const CatalogRepositoryImpl({required this._api, required this._store});

  static const _key = 'catalog';
  final ApiClient _api;
  final KeyValueStore _store;

  @override
  Future<Catalog> load() async {
    try {
      final results = await Future.wait([_api.get('/projects'), _api.get('/users'), _loadMovementTypes()]);
      final catalog = Catalog(
        projects: (results[0]['items'] as List<dynamic>)
            .cast<Map<String, dynamic>>()
            .map(CatalogModel.projectFromJson)
            .toList(),
        people: (results[1]['items'] as List<dynamic>)
            .cast<Map<String, dynamic>>()
            .map(CatalogModel.personFromJson)
            .toList(),
        movementTypes: (results[2]['items'] as List<dynamic>)
            .cast<Map<String, dynamic>>()
            .map(CatalogModel.movementTypeFromJson)
            .toList(),
      );
      await _store.put(_key, jsonEncode(CatalogModel.toJson(catalog)));
      return catalog;
    } on NetworkFailure {
      final raw = _store.get(_key);
      if (raw == null) rethrow;
      return CatalogModel.fromJson(jsonDecode(raw) as Map<String, dynamic>);
    }
  }

  /// Un backend anterior a los tipos configurables no tiene la ruta: se usan los del sistema.
  Future<Map<String, dynamic>> _loadMovementTypes() async {
    try {
      return await _api.get('/movement-types');
    } on NotFoundFailure {
      return {
        'items': [for (final t in MovementType.builtIns) CatalogModel.movementTypeToJson(t)],
      };
    }
  }
}
