enum AssetType {
  herramienta('Herramienta'),
  equipo('Equipo'),
  andamio('Andamio'),
  componente('Componente');

  const AssetType(this.label);
  final String label;

  static AssetType parse(String v) => AssetType.values.byName(v);
}

enum AssetStatus {
  disponible('Disponible'),
  enUso('En obra'),
  prestado('Prestado'),
  mantenimiento('En mantenimiento'),
  danado('Dañado'),
  perdido('Perdido'),
  baja('De baja');

  const AssetStatus(this.label);
  final String label;

  /// Nombre usado por la API (`en_uso`).
  String get apiValue => this == enUso ? 'en_uso' : name;

  /// Está en manos de alguien (obra o préstamo).
  bool get isAssigned => this == enUso || this == prestado;

  static AssetStatus parse(String v) => AssetStatus.values.firstWhere((s) => s.apiValue == v);
}

class Asset {
  const Asset({
    required this.id,
    required this.code,
    required this.type,
    required this.name,
    required this.status,
    this.brand,
    this.serial,
    this.currentProjectId,
    this.currentResponsibleId,
    this.location,
    this.lastMovementAt,
  });

  final String id;
  final String code;
  final AssetType type;
  final String name;
  final AssetStatus status;
  final String? brand;
  final String? serial;
  final String? currentProjectId;
  final String? currentResponsibleId;
  final String? location;
  final DateTime? lastMovementAt;
}

extension AssetProjection on Asset {
  /// Estado que tendrá el activo tras aplicar un movimiento (usado en modo offline).
  Asset projectWith({
    required AssetStatus status,
    required String? projectId,
    required String? responsibleId,
    required String? location,
    required DateTime at,
  }) => Asset(
    id: id,
    code: code,
    type: type,
    name: name,
    brand: brand,
    serial: serial,
    status: status,
    currentProjectId: projectId,
    currentResponsibleId: responsibleId,
    location: location ?? this.location,
    lastMovementAt: at,
  );
}
