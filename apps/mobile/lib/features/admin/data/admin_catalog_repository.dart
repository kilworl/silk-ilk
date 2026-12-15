import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/di/core_providers.dart';
import '../../../core/network/api_client.dart';
import '../../assets/data/models/asset_model.dart';
import '../../assets/domain/entities/asset.dart';

final adminCatalogRepositoryProvider = Provider<AdminCatalogRepository>(
  (ref) => AdminCatalogRepository(ref.watch(apiClientProvider)),
);

class AdminProject {
  const AdminProject({
    required this.id,
    required this.code,
    required this.name,
    required this.active,
    this.client,
    this.location,
    this.createdAt,
  });

  factory AdminProject.fromJson(Map<String, dynamic> j) => AdminProject(
    id: j['id'] as String,
    code: j['code'] as String,
    name: j['name'] as String,
    client: j['client'] as String?,
    location: j['location'] as String?,
    active: j['active'] as bool? ?? true,
    createdAt: j['createdAt'] is String ? DateTime.tryParse(j['createdAt'] as String) : null,
  );

  final String id;
  final String code;
  final String name;
  final String? client;
  final String? location;
  final bool active;
  final DateTime? createdAt;
}

class AssetCategoryOption {
  const AssetCategoryOption({
    required this.type,
    required this.code,
    required this.label,
    required this.prefix,
  });

  final AssetType type;
  final String code;
  final String label;
  final String prefix;
}

class AdminMovementType {
  const AdminMovementType({
    required this.id,
    required this.code,
    required this.name,
    required this.fromStatuses,
    required this.requiresProject,
    required this.requiresResponsible,
    required this.requiresPhotos,
    required this.system,
    required this.active,
    this.description,
    this.toStatus,
  });

  factory AdminMovementType.fromJson(Map<String, dynamic> j) => AdminMovementType(
    id: j['id'] as String,
    code: j['code'] as String,
    name: j['name'] as String,
    description: j['description'] as String?,
    fromStatuses: [
      for (final s in (j['fromStatuses'] as List<dynamic>? ?? const <dynamic>[]).cast<String>())
        AssetStatus.parse(s),
    ],
    toStatus: j['toStatus'] == null ? null : AssetStatus.parse(j['toStatus'] as String),
    requiresProject: j['requiresProject'] as bool? ?? false,
    requiresResponsible: j['requiresResponsible'] as bool? ?? false,
    requiresPhotos: j['requiresPhotos'] as bool? ?? false,
    system: j['system'] as bool? ?? false,
    active: j['active'] as bool? ?? true,
  );

  final String id;
  final String code;
  final String name;
  final String? description;
  final List<AssetStatus> fromStatuses;
  final AssetStatus? toStatus;
  final bool requiresProject;
  final bool requiresResponsible;
  final bool requiresPhotos;
  final bool system;
  final bool active;
}

class AdminCatalogRepository {
  AdminCatalogRepository(this._api);

  final ApiClient _api;

  static const List<AssetCategoryOption> _categories = [
    AssetCategoryOption(
      type: AssetType.herramienta,
      code: 'herramienta',
      label: 'Herramienta',
      prefix: 'HER',
    ),
    AssetCategoryOption(
      type: AssetType.equipo,
      code: 'equipo',
      label: 'Equipo',
      prefix: 'EQP',
    ),
    AssetCategoryOption(
      type: AssetType.andamio,
      code: 'andamio',
      label: 'Andamio',
      prefix: 'AND',
    ),
    AssetCategoryOption(
      type: AssetType.componente,
      code: 'componente',
      label: 'Componente',
      prefix: 'COM',
    ),
  ];

  Future<List<AdminProject>> listProjects({bool includeInactive = true}) async {
    final res = await _api.get(
      '/projects',
      query: includeInactive ? const {'includeInactive': 'true'} : null,
    );
    final raw = res['items'];
    if (raw is! List) return const [];
    return raw.cast<Map<String, dynamic>>().map(AdminProject.fromJson).toList();
  }

  Future<AdminProject> createProject({
    required String code,
    required String name,
    String? client,
    String? location,
  }) async {
    final trimmedClient = client?.trim();
    final trimmedLocation = location?.trim();
    final body = <String, dynamic>{
      'code': code.trim().toUpperCase(),
      'name': name.trim(),
      if (trimmedClient != null && trimmedClient.isNotEmpty) 'client': trimmedClient,
      if (trimmedLocation != null && trimmedLocation.isNotEmpty) 'location': trimmedLocation,
    };
    final res = await _api.post('/projects', body);
    return AdminProject.fromJson(res);
  }

  Future<AdminProject> toggleProject(String id, {required bool active}) async {
    final res = await _api.patch('/projects/$id', {'active': active});
    return AdminProject.fromJson(res);
  }

  Future<List<AssetCategoryOption>> listCategories() async => _categories;

  Future<List<AdminMovementType>> listMovementTypes() async {
    final res = await _api.get('/movement-types');
    final raw = res['items'];
    if (raw is! List) return const [];
    return raw.cast<Map<String, dynamic>>().map(AdminMovementType.fromJson).toList();
  }

  Future<AdminMovementType> createMovementType({
    required String code,
    required String name,
    required List<AssetStatus> fromStatuses,
    required AssetStatus? toStatus,
    String? description,
    bool requiresProject = false,
    bool requiresResponsible = false,
    bool requiresPhotos = false,
  }) async {
    final trimmedDesc = description?.trim();
    final body = <String, dynamic>{
      'code': code.trim().toLowerCase(),
      'name': name.trim(),
      if (trimmedDesc != null && trimmedDesc.isNotEmpty) 'description': trimmedDesc,
      'fromStatuses': [for (final s in fromStatuses) s.apiValue],
      'toStatus': toStatus?.apiValue,
      'requiresProject': requiresProject,
      'requiresResponsible': requiresResponsible,
      'requiresPhotos': requiresPhotos,
    };
    final res = await _api.post('/movement-types', body);
    return AdminMovementType.fromJson(res);
  }

  Future<AdminMovementType> updateMovementType(
    String id, {
    required String name,
    required List<AssetStatus> fromStatuses,
    required AssetStatus? toStatus,
    String? description,
    bool requiresProject = false,
    bool requiresResponsible = false,
    bool requiresPhotos = false,
  }) async {
    final trimmedDesc = description?.trim();
    final body = <String, dynamic>{
      'name': name.trim(),
      'description': (trimmedDesc == null || trimmedDesc.isEmpty) ? null : trimmedDesc,
      'fromStatuses': [for (final s in fromStatuses) s.apiValue],
      'toStatus': toStatus?.apiValue,
      'requiresProject': requiresProject,
      'requiresResponsible': requiresResponsible,
      'requiresPhotos': requiresPhotos,
    };
    final res = await _api.patch('/movement-types/$id', body);
    return AdminMovementType.fromJson(res);
  }

  Future<AdminMovementType> toggleMovementType(String id, {required bool active}) async {
    final res = await _api.patch('/movement-types/$id', {'active': active});
    return AdminMovementType.fromJson(res);
  }

  Future<Asset> createAsset({
    required AssetType type,
    required String name,
    String? brand,
    String? serial,
    String? location,
  }) async {
    final trimmedBrand = brand?.trim();
    final trimmedSerial = serial?.trim();
    final trimmedLocation = location?.trim();
    final body = <String, dynamic>{
      'type': type.name,
      'name': name.trim(),
      if (trimmedBrand != null && trimmedBrand.isNotEmpty) 'brand': trimmedBrand,
      if (trimmedSerial != null && trimmedSerial.isNotEmpty) 'serial': trimmedSerial,
      if (trimmedLocation != null && trimmedLocation.isNotEmpty) 'location': trimmedLocation,
    };
    final res = await _api.post('/assets', body);
    return AssetModel.fromJson(res);
  }
}
