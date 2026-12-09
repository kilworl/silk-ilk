enum AlertKind {
  sinDevolver('sin_devolver', 'Sin devolver'),
  usoProlongado('uso_prolongado', 'Uso prolongado'),
  mantenimientoProlongado('mantenimiento_prolongado', 'Mantenimiento prolongado');

  const AlertKind(this.apiValue, this.label);
  final String apiValue;
  final String label;

  static AlertKind? parse(String value) => values.where((k) => k.apiValue == value).firstOrNull;
}

/// Indicadores del inicio (GET /dashboard + GET /alerts).
class DashboardSummary {
  const DashboardSummary({
    required this.totalAssets,
    required this.movementsToday,
    required this.fetchedAt,
    this.alerts,
    this.fromCache = false,
  });

  final int totalAssets;
  final int movementsToday;

  /// null = el rol no tiene permiso de alertas.
  final Map<AlertKind, int>? alerts;
  final DateTime fetchedAt;

  /// true = se muestra la última copia guardada porque no hay señal.
  final bool fromCache;

  DashboardSummary cached() => DashboardSummary(
    totalAssets: totalAssets,
    movementsToday: movementsToday,
    fetchedAt: fetchedAt,
    alerts: alerts,
    fromCache: true,
  );
}
