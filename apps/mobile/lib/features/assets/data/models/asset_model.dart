import '../../domain/entities/asset.dart';
import '../../domain/entities/movement_record.dart';
import '../../domain/entities/movement_type.dart';

abstract final class AssetModel {
  static Asset fromJson(Map<String, dynamic> j) => Asset(
    id: j['id'] as String,
    code: j['code'] as String,
    type: AssetType.parse(j['type'] as String),
    name: j['name'] as String,
    status: AssetStatus.parse(j['status'] as String),
    brand: j['brand'] as String?,
    serial: j['serial'] as String?,
    currentProjectId: j['currentProjectId'] as String?,
    currentResponsibleId: j['currentResponsibleId'] as String?,
    location: j['location'] as String?,
    lastMovementAt: _date(j['lastMovementAt']),
  );

  static Map<String, dynamic> toJson(Asset a) => {
    'id': a.id,
    'code': a.code,
    'type': a.type.name,
    'name': a.name,
    'status': a.status.apiValue,
    'brand': a.brand,
    'serial': a.serial,
    'currentProjectId': a.currentProjectId,
    'currentResponsibleId': a.currentResponsibleId,
    'location': a.location,
    'lastMovementAt': a.lastMovementAt?.toIso8601String(),
  };

  static MovementRecord movementFromJson(Map<String, dynamic> j) => MovementRecord(
    id: j['id'] as String,
    type: MovementType.parse(j['type'] as String),
    occurredAt: DateTime.parse(j['occurredAt'] as String),
    toProjectId: j['toProjectId'] as String?,
    fromProjectId: j['fromProjectId'] as String?,
    responsibleId: j['responsibleId'] as String?,
    performedById: j['performedById'] as String?,
    location: j['location'] as String?,
    notes: j['notes'] as String?,
  );

  static DateTime? _date(Object? v) => v is String ? DateTime.parse(v) : null;
}
