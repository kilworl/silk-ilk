import 'movement_type.dart';

/// Movimiento ya registrado en el servidor (historial del activo).
class MovementRecord {
  const MovementRecord({
    required this.id,
    required this.type,
    required this.occurredAt,
    this.toProjectId,
    this.fromProjectId,
    this.responsibleId,
    this.performedById,
    this.location,
    this.notes,
  });

  final String id;
  final MovementType type;
  final DateTime occurredAt;
  final String? toProjectId;
  final String? fromProjectId;
  final String? responsibleId;
  final String? performedById;
  final String? location;
  final String? notes;
}
