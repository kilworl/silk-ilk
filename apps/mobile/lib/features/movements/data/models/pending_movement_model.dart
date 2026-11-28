import 'dart:convert';

import '../../../assets/domain/entities/movement_type.dart';
import '../../domain/entities/pending_movement.dart';

abstract final class PendingMovementModel {
  /// Cuerpo esperado por `POST /movements` y `/movements/sync`.
  static Map<String, dynamic> toApi(PendingMovement m) => {
    'clientId': m.clientId,
    'assetId': m.assetId,
    'type': m.type.apiValue,
    'projectId': m.projectId,
    'responsibleId': m.responsibleId,
    'location': m.location,
    'latitude': m.latitude,
    'longitude': m.longitude,
    'notes': m.notes,
    'occurredAt': m.occurredAt.toUtc().toIso8601String(),
    'photoKeys': m.photoKeys,
  };

  static String encode(PendingMovement m) => jsonEncode({
    ...toApi(m),
    'assetCode': m.assetCode,
    'status': m.status.name,
    'error': m.error,
    'localPhotoPaths': m.localPhotoPaths,
  });

  static PendingMovement decode(String raw) {
    final j = jsonDecode(raw) as Map<String, dynamic>;
    return PendingMovement(
      clientId: j['clientId'] as String,
      assetId: j['assetId'] as String,
      assetCode: j['assetCode'] as String,
      type: MovementType.parse(j['type'] as String),
      occurredAt: DateTime.parse(j['occurredAt'] as String),
      projectId: j['projectId'] as String?,
      responsibleId: j['responsibleId'] as String?,
      location: j['location'] as String?,
      latitude: (j['latitude'] as num?)?.toDouble(),
      longitude: (j['longitude'] as num?)?.toDouble(),
      notes: j['notes'] as String?,
      localPhotoPaths: ((j['localPhotoPaths'] as List<dynamic>?) ?? const []).cast<String>(),
      photoKeys: ((j['photoKeys'] as List<dynamic>?) ?? const []).cast<String>(),
      status: PendingStatus.values.byName(j['status'] as String),
      error: j['error'] as String?,
    );
  }
}
