import '../../../assets/domain/entities/movement_type.dart';

enum PendingStatus { pending, rejected }

/// Movimiento capturado en el celular. Se identifica por [clientId] (UUID del dispositivo)
/// para que reenviarlo nunca lo duplique en el servidor.
class PendingMovement {
  const PendingMovement({
    required this.clientId,
    required this.assetId,
    required this.assetCode,
    required this.type,
    required this.occurredAt,
    this.projectId,
    this.responsibleId,
    this.location,
    this.latitude,
    this.longitude,
    this.notes,
    this.localPhotoPaths = const [],
    this.photoKeys = const [],
    this.status = PendingStatus.pending,
    this.error,
  });

  final String clientId;
  final String assetId;
  final String assetCode;
  final MovementType type;
  final DateTime occurredAt;
  final String? projectId;
  final String? responsibleId;
  final String? location;
  final double? latitude;
  final double? longitude;
  final String? notes;

  /// JPEGs locales pendientes de subir (modo offline).
  final List<String> localPhotoPaths;

  /// Claves ya subidas al almacenamiento de objetos.
  final List<String> photoKeys;
  final PendingStatus status;
  final String? error;

  PendingMovement rejected(String reason) => copyWith(status: PendingStatus.rejected, error: reason);

  PendingMovement copyWith({
    List<String>? localPhotoPaths,
    List<String>? photoKeys,
    PendingStatus? status,
    String? error,
  }) => PendingMovement(
    clientId: clientId,
    assetId: assetId,
    assetCode: assetCode,
    type: type,
    occurredAt: occurredAt,
    projectId: projectId,
    responsibleId: responsibleId,
    location: location,
    latitude: latitude,
    longitude: longitude,
    notes: notes,
    localPhotoPaths: localPhotoPaths ?? this.localPhotoPaths,
    photoKeys: photoKeys ?? this.photoKeys,
    status: status ?? this.status,
    error: error ?? this.error,
  );
}

enum SubmitOutcome {
  /// Registrado en el servidor.
  synced,

  /// Guardado en la cola local; se enviará al recuperar señal.
  queued,
}

class SyncReport {
  const SyncReport({this.applied = 0, this.rejected = 0, this.remaining = 0});

  final int applied;
  final int rejected;
  final int remaining;
}
