import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/di/core_providers.dart';
import '../../../core/network/api_client.dart';

/// Evidencia fotográfica asociada a un movimiento.
class MovementPhotoItem {
  const MovementPhotoItem({
    required this.id,
    this.url,
    this.thumbUrl,
    this.contentType,
  });

  factory MovementPhotoItem.fromJson(Map<String, dynamic> json) => MovementPhotoItem(
    id: _asString(json['id']),
    url: _asNullableString(json['url'] ?? json['downloadUrl'] ?? json['download_url']),
    thumbUrl: _asNullableString(json['thumbUrl'] ?? json['thumb_url'] ?? json['url']),
    contentType: _asNullableString(json['contentType'] ?? json['content_type']),
  );

  final String id;
  final String? url;
  final String? thumbUrl;
  final String? contentType;

  String? get displayUrl => thumbUrl ?? url;
}

/// Elemento del historial global de movimientos (`GET /movements`).
class GlobalMovementItem {
  const GlobalMovementItem({
    required this.id,
    required this.assetId,
    required this.assetCode,
    required this.assetName,
    required this.typeCode,
    required this.occurredAt,
    this.fromStatus,
    this.toStatus,
    this.fromProjectId,
    this.projectId,
    this.projectName,
    this.responsibleId,
    this.responsibleName,
    this.performedById,
    this.performedByName,
    this.location,
    this.notes,
    this.expectedReturnAt,
    this.photos = const [],
  });

  factory GlobalMovementItem.fromJson(Map<String, dynamic> json) {
    final assetMap = _asMap(json['asset']);
    final projectMap = _asMap(json['toProject'] ?? json['project']);
    final responsibleMap = _asMap(json['responsible']);
    final performedByMap = _asMap(json['performedBy'] ?? json['performed_by'] ?? json['actor']);

    final rawPhotos = json['photos'];
    final photos = <MovementPhotoItem>[];
    if (rawPhotos is List<dynamic>) {
      for (final entry in rawPhotos) {
        if (entry is Map<String, dynamic>) {
          photos.add(MovementPhotoItem.fromJson(entry));
        } else if (entry is String && entry.trim().isNotEmpty) {
          photos.add(MovementPhotoItem(id: entry, url: entry, thumbUrl: entry));
        }
      }
    }
    final fallbackPhoto = _asNullableString(
      json['thumbUrl'] ?? json['thumb_url'] ?? json['photoUrl'] ?? json['photo_url'],
    );
    if (photos.isEmpty && fallbackPhoto != null) {
      photos.add(MovementPhotoItem(id: 'primary', url: fallbackPhoto, thumbUrl: fallbackPhoto));
    }

    return GlobalMovementItem(
      id: _asString(json['id']),
      assetId: _asString(json['assetId'] ?? json['asset_id'] ?? assetMap?['id']),
      assetCode: _asString(
        json['assetCode'] ?? json['asset_code'] ?? assetMap?['code'],
        fallback: '—',
      ),
      assetName: _asString(
        json['assetName'] ?? json['asset_name'] ?? assetMap?['name'],
        fallback: 'Equipo sin nombre',
      ),
      typeCode: _asString(
        json['type'] ?? json['typeCode'] ?? json['type_code'],
        fallback: 'otro',
      ),
      fromStatus: _asNullableString(json['fromStatus'] ?? json['from_status']),
      toStatus: _asNullableString(json['toStatus'] ?? json['to_status']),
      fromProjectId: _asNullableString(json['fromProjectId'] ?? json['from_project_id']),
      projectId: _asNullableString(
        json['toProjectId'] ?? json['to_project_id'] ?? json['projectId'] ?? json['project_id'] ?? projectMap?['id'],
      ),
      projectName: _asNullableString(
        json['projectName'] ?? json['project_name'] ?? json['toProjectName'] ?? projectMap?['name'],
      ),
      responsibleId: _asNullableString(
        json['responsibleId'] ?? json['responsible_id'] ?? responsibleMap?['id'],
      ),
      responsibleName: _asNullableString(
        json['responsibleName'] ?? json['responsible_name'] ?? responsibleMap?['name'],
      ),
      performedById: _asNullableString(
        json['performedById'] ?? json['performed_by_id'] ?? performedByMap?['id'],
      ),
      performedByName: _asNullableString(
        json['performedByName'] ?? json['performed_by_name'] ?? performedByMap?['name'],
      ),
      location: _asNullableString(json['location']),
      notes: _asNullableString(json['notes'] ?? json['observations'] ?? json['observaciones']),
      expectedReturnAt: _asDateTime(json['expectedReturnAt'] ?? json['expected_return_at']),
      occurredAt: _asDateTime(
        json['occurredAt'] ?? json['occurred_at'] ?? json['recordedAt'] ?? json['createdAt'],
      ),
      photos: photos,
    );
  }

  final String id;
  final String assetId;
  final String assetCode;
  final String assetName;
  final String typeCode;
  final String? fromStatus;
  final String? toStatus;
  final String? fromProjectId;
  final String? projectId;
  final String? projectName;
  final String? responsibleId;
  final String? responsibleName;
  final String? performedById;
  final String? performedByName;
  final String? location;
  final String? notes;
  final DateTime? expectedReturnAt;
  final DateTime? occurredAt;
  final List<MovementPhotoItem> photos;

  bool get hasNotes => notes != null && notes!.trim().isNotEmpty;

  String? get primaryPhotoUrl {
    for (final photo in photos) {
      final candidate = photo.displayUrl;
      if (candidate != null && candidate.isNotEmpty) return candidate;
    }
    return null;
  }

  bool matchesSearch(
    String query, {
    String? resolvedProjectName,
    String? resolvedResponsibleName,
    String? resolvedTypeLabel,
  }) {
    final q = query.trim().toLowerCase();
    if (q.isEmpty) return true;
    final haystack = <String>[
      assetName,
      assetCode,
      typeCode,
      ?resolvedTypeLabel,
      ?notes,
      ?location,
      ?projectName,
      ?resolvedProjectName,
      ?responsibleName,
      ?resolvedResponsibleName,
      ?performedByName,
    ].join(' ').toLowerCase();
    return haystack.contains(q);
  }
}

/// Alerta operativa devuelta por `GET /alerts`.
class AlertItem {
  const AlertItem({
    required this.type,
    required this.assetId,
    required this.assetCode,
    required this.assetName,
    required this.days,
    this.projectId,
    this.projectName,
    this.responsibleId,
    this.responsibleName,
    this.since,
    this.detail,
  });

  factory AlertItem.fromJson(Map<String, dynamic> json) {
    final assetMap = _asMap(json['asset']);
    final projectMap = _asMap(json['project']);
    final responsibleMap = _asMap(json['responsible']);
    return AlertItem(
      type: _asString(json['type'] ?? json['kind'], fallback: 'sin_devolver'),
      assetId: _asString(json['assetId'] ?? json['asset_id'] ?? assetMap?['id']),
      assetCode: _asString(
        json['assetCode'] ?? json['asset_code'] ?? assetMap?['code'],
        fallback: '—',
      ),
      assetName: _asString(
        json['assetName'] ?? json['asset_name'] ?? assetMap?['name'],
        fallback: 'Equipo sin nombre',
      ),
      projectId: _asNullableString(json['projectId'] ?? json['project_id'] ?? projectMap?['id']),
      projectName: _asNullableString(
        json['projectName'] ?? json['project_name'] ?? projectMap?['name'],
      ),
      responsibleId: _asNullableString(
        json['responsibleId'] ?? json['responsible_id'] ?? responsibleMap?['id'],
      ),
      responsibleName: _asNullableString(
        json['responsibleName'] ?? json['responsible_name'] ?? responsibleMap?['name'],
      ),
      days: _asInt(json['days'] ?? json['daysElapsed'] ?? json['days_elapsed']) ?? 0,
      since: _asDateTime(json['since'] ?? json['expectedReturnAt'] ?? json['createdAt']),
      detail: _asNullableString(json['detail'] ?? json['message']),
    );
  }

  static const typeSinDevolver = 'sin_devolver';
  static const typeUsoProlongado = 'uso_prolongado';
  static const typeMantenimientoProlongado = 'mantenimiento_prolongado';

  final String type;
  final String assetId;
  final String assetCode;
  final String assetName;
  final String? projectId;
  final String? projectName;
  final String? responsibleId;
  final String? responsibleName;
  final int days;
  final DateTime? since;
  final String? detail;

  String get label => switch (type) {
    typeSinDevolver => 'Sin devolver',
    typeUsoProlongado => 'Uso prolongado',
    typeMantenimientoProlongado => 'Mantenimiento prolongado',
    _ => type.replaceAll('_', ' '),
  };

  String get daysLabel => days == 1 ? '1 día' : '$days días';
}

class AdminReportsRepository {
  const AdminReportsRepository(this._api);

  final ApiClient _api;

  /// Consulta `GET /movements` con filtro opcional por tipo y búsqueda local.
  Future<List<GlobalMovementItem>> listMovements({
    String? search,
    String? typeCode,
    int limit = 50,
  }) async {
    final query = <String, dynamic>{
      'limit': limit.clamp(1, 100),
      if (typeCode != null && typeCode.trim().isNotEmpty) 'type': typeCode.trim(),
    };
    final json = await _api.get('/movements', query: query);
    final raw = json['items'] ?? json['movements'] ?? json['data'] ?? const <dynamic>[];
    final items = raw is List<dynamic>
        ? raw.whereType<Map<String, dynamic>>().map(GlobalMovementItem.fromJson).toList()
        : const <GlobalMovementItem>[];
    if (search != null && search.trim().isNotEmpty) {
      return items.where((item) => item.matchesSearch(search)).toList();
    }
    return items;
  }

  /// Consulta `GET /alerts` y devuelve las alertas operativas activas.
  Future<List<AlertItem>> listAlerts() async {
    final json = await _api.get('/alerts');
    final raw = json['alerts'] ?? json['items'] ?? json['data'] ?? const <dynamic>[];
    if (raw is! List<dynamic>) return const <AlertItem>[];
    return raw.whereType<Map<String, dynamic>>().map(AlertItem.fromJson).toList();
  }
}

final adminReportsRepositoryProvider = Provider<AdminReportsRepository>(
  (ref) => AdminReportsRepository(ref.watch(apiClientProvider)),
);

Map<String, dynamic>? _asMap(Object? value) => value is Map<String, dynamic> ? value : null;

String _asString(Object? value, {String fallback = ''}) {
  if (value == null) return fallback;
  final text = value.toString().trim();
  return text.isEmpty ? fallback : text;
}

String? _asNullableString(Object? value) {
  if (value == null) return null;
  final text = value.toString().trim();
  return text.isEmpty ? null : text;
}

int? _asInt(Object? value) {
  if (value is int) return value;
  if (value is num) return value.round();
  if (value is String) return int.tryParse(value.trim());
  return null;
}

DateTime? _asDateTime(Object? value) {
  if (value is DateTime) return value;
  if (value is String && value.trim().isNotEmpty) return DateTime.tryParse(value.trim());
  return null;
}
