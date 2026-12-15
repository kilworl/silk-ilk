import 'asset.dart';

/// Regla de un campo del formulario de movimiento.
enum FieldRule { hidden, optional, required }

/// Tipo de movimiento: dato, no enum. Los tipos del sistema viven en código
/// ([builtIns], espejo del backend) y los que crea el administrador llegan por
/// `/movement-types` y se guardan en caché para usarlos sin señal.
class MovementType {
  const MovementType({
    required this.apiValue,
    required this.label,
    required this.from,
    required this.to,
    this.description,
    this.requiresProject = false,
    this.requiresResponsible = false,
    this.requiresPhotos = false,
    this.system = true,
    this.active = true,
  });

  /// Tipo desconocido (p. ej. uno personalizado que ya no está en la caché):
  /// solo sirve para mostrar el historial, nunca para registrar.
  factory MovementType.unknown(String code) {
    final words = code.replaceAll('_', ' ').trim();
    final label = words.isEmpty ? code : '${words[0].toUpperCase()}${words.substring(1)}';
    return MovementType(apiValue: code, label: label, from: const [], to: null, system: false, active: false);
  }

  static const salida = MovementType(
    apiValue: 'salida',
    label: 'Salida a obra',
    description: 'Sale de bodega hacia un proyecto con un responsable.',
    from: [AssetStatus.disponible],
    to: AssetStatus.enUso,
    requiresProject: true,
    requiresResponsible: true,
  );
  static const traslado = MovementType(
    apiValue: 'traslado',
    label: 'Traslado',
    description: 'Cambia de proyecto o de responsable sin pasar por bodega.',
    from: [AssetStatus.enUso],
    to: AssetStatus.enUso,
    requiresProject: true,
    requiresResponsible: true,
  );
  static const devolucion = MovementType(
    apiValue: 'devolucion',
    label: 'Devolución a bodega / oficina',
    description: 'Vuelve a bodega u oficina desde obra, préstamo, daño o mantenimiento y queda disponible.',
    from: [AssetStatus.enUso, AssetStatus.prestado, AssetStatus.danado, AssetStatus.mantenimiento],
    to: AssetStatus.disponible,
  );
  static const envioMantenimiento = MovementType(
    apiValue: 'envio_mantenimiento',
    label: 'Envío a mantenimiento',
    description: 'Se envía a revisión o reparación.',
    from: [AssetStatus.disponible, AssetStatus.enUso, AssetStatus.danado],
    to: AssetStatus.mantenimiento,
  );
  static const retornoMantenimiento = MovementType(
    apiValue: 'retorno_mantenimiento',
    label: 'Reparado · Retorno a disponible',
    description: 'Queda reparado o listo tras mantenimiento y vuelve a estar disponible.',
    from: [AssetStatus.mantenimiento, AssetStatus.danado],
    to: AssetStatus.disponible,
  );
  static const prestamo = MovementType(
    apiValue: 'prestamo',
    label: 'Préstamo',
    description: 'Se presta a un tercero u otra área; queda un responsable.',
    from: [AssetStatus.disponible],
    to: AssetStatus.prestado,
    requiresResponsible: true,
  );
  static const reporteDano = MovementType(
    apiValue: 'reporte_dano',
    label: 'Reportar daño',
    description: 'Se reporta un daño; se exige evidencia fotográfica.',
    from: [AssetStatus.disponible, AssetStatus.enUso, AssetStatus.prestado, AssetStatus.mantenimiento],
    to: AssetStatus.danado,
    requiresPhotos: true,
  );
  static const reportePerdida = MovementType(
    apiValue: 'reporte_perdida',
    label: 'Reporte de pérdida',
    description: 'Se reporta como perdido o extraviado.',
    from: [AssetStatus.disponible, AssetStatus.enUso, AssetStatus.prestado],
    to: AssetStatus.perdido,
  );
  static const recuperacion = MovementType(
    apiValue: 'recuperacion',
    label: 'Recuperación',
    description: 'Un activo perdido aparece y vuelve a quedar disponible.',
    from: [AssetStatus.perdido],
    to: AssetStatus.disponible,
  );
  static const baja = MovementType(
    apiValue: 'baja',
    label: 'Baja definitiva',
    description: 'Se retira del inventario. No tiene vuelta atrás.',
    from: [AssetStatus.disponible, AssetStatus.mantenimiento, AssetStatus.danado],
    to: AssetStatus.baja,
  );
  static const inspeccion = MovementType(
    apiValue: 'inspeccion',
    label: 'Revisión / Inspección',
    description: 'Revisión de campo: no cambia el estado, deja fotos y comentarios.',
    from: [
      AssetStatus.disponible,
      AssetStatus.enUso,
      AssetStatus.prestado,
      AssetStatus.mantenimiento,
      AssetStatus.danado,
    ],
    to: null,
    requiresPhotos: true,
  );

  /// Tipos del sistema (mismo orden que el backend).
  static const builtIns = <MovementType>[
    salida,
    traslado,
    devolucion,
    envioMantenimiento,
    retornoMantenimiento,
    prestamo,
    reporteDano,
    reportePerdida,
    recuperacion,
    baja,
    inspeccion,
  ];

  /// Código que viaja por la API (`salida`, `inspeccion_altura`…).
  final String apiValue;
  final String label;
  final String? description;
  final List<AssetStatus> from;

  /// Estado resultante; `null` = el movimiento solo deja registro ("sin cambio").
  final AssetStatus? to;
  final bool requiresProject;
  final bool requiresResponsible;
  final bool requiresPhotos;
  final bool system;
  final bool active;

  /// El activo queda en manos de alguien (en uso o prestado).
  bool get holds => to != null && to!.isAssigned;

  FieldRule get projectRule => requiresProject
      ? FieldRule.required
      : holds
      ? FieldRule.optional
      : FieldRule.hidden;

  FieldRule get responsibleRule => requiresResponsible
      ? FieldRule.required
      : holds
      ? FieldRule.optional
      : FieldRule.hidden;

  bool canApplyTo(AssetStatus status) => active && from.contains(status);

  /// Tipos que se pueden registrar sobre un activo en [status].
  static List<MovementType> allowedFor(AssetStatus status, {Iterable<MovementType> catalog = builtIns}) =>
      catalog.where((t) => t.canApplyTo(status)).toList();

  /// Busca por código; si no existe devuelve un tipo "desconocido" (no lanza).
  static MovementType parse(String code, {Iterable<MovementType> catalog = builtIns}) =>
      catalog.where((t) => t.apiValue == code).firstOrNull ?? MovementType.unknown(code);

  @override
  bool operator ==(Object other) => other is MovementType && other.apiValue == apiValue;

  @override
  int get hashCode => apiValue.hashCode;

  @override
  String toString() => 'MovementType($apiValue)';
}
