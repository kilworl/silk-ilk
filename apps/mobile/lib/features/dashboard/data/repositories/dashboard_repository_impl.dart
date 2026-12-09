import 'dart:convert';

import '../../../../core/error/failure.dart';
import '../../../../core/network/api_client.dart';
import '../../../../core/storage/key_value_store.dart';
import '../../domain/entities/dashboard_summary.dart';
import '../../domain/repositories/dashboard_repository.dart';

/// Network-first con la última copia en Hive para mostrar algo sin señal.
class DashboardRepositoryImpl implements DashboardRepository {
  const DashboardRepositoryImpl({required this._api, required this._store, DateTime Function()? now})
    : _now = now ?? DateTime.now;

  final ApiClient _api;
  final KeyValueStore _store;
  final DateTime Function() _now;

  static const _key = 'summary';

  @override
  Future<DashboardSummary> load({required bool includeAlerts}) async {
    try {
      final results = await Future.wait([_api.get('/dashboard'), if (includeAlerts) _api.get('/alerts')]);
      final summary = DashboardSummary(
        totalAssets: (results[0]['totalAssets'] as num?)?.toInt() ?? 0,
        movementsToday: (results[0]['movementsToday'] as num?)?.toInt() ?? 0,
        fetchedAt: _now(),
        alerts: includeAlerts ? countAlerts(results[1]['alerts'] as List<dynamic>? ?? const []) : null,
      );
      await _store.put(_key, jsonEncode(_toJson(summary)));
      return summary;
    } on NetworkFailure {
      final raw = _store.get(_key);
      if (raw == null) rethrow;
      return _fromJson(jsonDecode(raw) as Map<String, dynamic>).cached();
    }
  }

  static Map<AlertKind, int> countAlerts(List<dynamic> alerts) {
    final counts = {for (final k in AlertKind.values) k: 0};
    for (final a in alerts.cast<Map<String, dynamic>>()) {
      final kind = AlertKind.parse(a['type'] as String? ?? '');
      if (kind != null) counts[kind] = counts[kind]! + 1;
    }
    return counts;
  }

  static Map<String, dynamic> _toJson(DashboardSummary s) => {
    'totalAssets': s.totalAssets,
    'movementsToday': s.movementsToday,
    'fetchedAt': s.fetchedAt.toIso8601String(),
    if (s.alerts != null) 'alerts': {for (final e in s.alerts!.entries) e.key.apiValue: e.value},
  };

  static DashboardSummary _fromJson(Map<String, dynamic> json) {
    final alerts = json['alerts'] as Map<String, dynamic>?;
    return DashboardSummary(
      totalAssets: json['totalAssets'] as int,
      movementsToday: json['movementsToday'] as int,
      fetchedAt: DateTime.parse(json['fetchedAt'] as String),
      alerts: alerts == null
          ? null
          : {
              for (final e in alerts.entries)
                if (AlertKind.parse(e.key) != null) AlertKind.parse(e.key)!: (e.value as num).toInt(),
            },
    );
  }
}
