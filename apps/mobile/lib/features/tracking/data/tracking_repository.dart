import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/di/core_providers.dart';
import '../../../core/network/api_client.dart';

/// Despacho logístico activo con seguimiento GPS en tiempo real.
class LiveDispatch {
  const LiveDispatch({
    required this.id,
    required this.code,
    required this.projectName,
    required this.driverName,
    required this.driverType,
    required this.vehicle,
    required this.itemsSummary,
    required this.status,
    required this.slaMinutes,
    required this.trackingToken,
    required this.createdAt,
    this.purpose = 'traslado',
    this.lastLat,
    this.lastLng,
    this.lastPingAt,
  });

  factory LiveDispatch.fromJson(Map<String, dynamic> json) {
    return LiveDispatch(
      id: _asString(json['id']),
      code: _asString(json['code'] ?? json['dispatchCode']),
      projectName: _asString(json['projectName'] ?? json['project_name'] ?? json['destinationName']),
      driverName: _asString(json['driverName'] ?? json['driver_name']),
      driverType: _asString(json['driverType'] ?? json['driver_type'], fallback: 'bodeguero'),
      vehicle: _asString(json['vehicle'] ?? json['vehicleType'] ?? json['vehicle_type']),
      purpose: _asString(
        json['purpose'] ?? json['dispatchPurpose'] ?? json['dispatch_purpose'],
        fallback: 'traslado',
      ),
      itemsSummary: _asString(json['itemsSummary'] ?? json['items_summary']),
      status: _asString(json['status'], fallback: 'en_ruta'),
      slaMinutes: _asInt(json['slaMinutes'] ?? json['sla_minutes']) ?? 60,
      trackingToken: _asString(json['trackingToken'] ?? json['tracking_token']),
      lastLat: _asDouble(json['lastLat'] ?? json['last_lat']),
      lastLng: _asDouble(json['lastLng'] ?? json['last_lng']),
      lastPingAt: _asDateTime(json['lastPingAt'] ?? json['last_ping_at']),
      createdAt: _asDateTime(json['createdAt'] ?? json['created_at']) ?? DateTime.now(),
    );
  }

  final String id;
  final String code;
  final String projectName;
  final String driverName;
  final String driverType;
  final String vehicle;
  final String purpose;
  final String itemsSummary;
  final String status;
  final int slaMinutes;
  final String trackingToken;
  final double? lastLat;
  final double? lastLng;
  final DateTime? lastPingAt;
  final DateTime createdAt;

  bool get isCompleted => status == 'entregado' || status == 'cancelado';

  bool get hasCoordinates => lastLat != null && lastLng != null;

  LiveDispatch copyWith({
    String? status,
    String? purpose,
    double? lastLat,
    double? lastLng,
    DateTime? lastPingAt,
  }) {
    return LiveDispatch(
      id: id,
      code: code,
      projectName: projectName,
      driverName: driverName,
      driverType: driverType,
      vehicle: vehicle,
      purpose: purpose ?? this.purpose,
      itemsSummary: itemsSummary,
      status: status ?? this.status,
      slaMinutes: slaMinutes,
      trackingToken: trackingToken,
      lastLat: lastLat ?? this.lastLat,
      lastLng: lastLng ?? this.lastLng,
      lastPingAt: lastPingAt ?? this.lastPingAt,
      createdAt: createdAt,
    );
  }
}

class TrackingRepository {
  const TrackingRepository(this._api);

  final ApiClient _api;

  Future<List<LiveDispatch>> listDispatches() async {
    final json = await _api.get('/tracking/dispatches');
    final raw = json['items'] ?? json['dispatches'] ?? json['data'] ?? const <dynamic>[];
    if (raw is! List<dynamic>) return const [];
    return raw.whereType<Map<String, dynamic>>().map(LiveDispatch.fromJson).toList();
  }

  Future<LiveDispatch> createDispatch({
    required String projectName,
    required String driverName,
    required String vehicle,
    required String itemsSummary,
    String driverType = 'bodeguero',
    String purpose = 'traslado',
    int slaMinutes = 60,
  }) async {
    final json = await _api.post('/tracking/dispatches', {
      'projectName': projectName.trim(),
      'driverName': driverName.trim(),
      'driverType': driverType,
      'vehicle': vehicle.trim(),
      'purpose': purpose,
      'itemsSummary': itemsSummary.trim(),
      'slaMinutes': slaMinutes,
    });
    final payload = json['dispatch'] ?? json['item'] ?? json['data'] ?? json;
    return LiveDispatch.fromJson(payload as Map<String, dynamic>);
  }

  Future<LiveDispatch?> sendPing(
    String token, {
    double? lat,
    double? lng,
    double? accuracy,
    double? speedKmh,
    String? status,
  }) async {
    final body = <String, dynamic>{
      if (lat != null) 'lat': lat,
      if (lng != null) 'lng': lng,
      if (accuracy != null) 'accuracy': accuracy,
      if (speedKmh != null) 'speedKmh': speedKmh,
      if (status != null) 'status': status,
    };
    final json = await _api.post('/tracking/public/${Uri.encodeComponent(token)}/ping', body);
    final payload = json['dispatch'] ?? json['item'] ?? json['data'];
    if (payload is Map<String, dynamic>) {
      return LiveDispatch.fromJson(payload);
    }
    return null;
  }
}

final trackingRepositoryProvider = Provider<TrackingRepository>(
  (ref) => TrackingRepository(ref.watch(apiClientProvider)),
);

String _asString(Object? value, {String fallback = ''}) {
  if (value == null) return fallback;
  final text = value.toString().trim();
  return text.isEmpty ? fallback : text;
}

int? _asInt(Object? value) {
  if (value is int) return value;
  if (value is num) return value.round();
  if (value is String) return int.tryParse(value);
  return null;
}

double? _asDouble(Object? value) {
  if (value is double) return value;
  if (value is num) return value.toDouble();
  if (value is String) return double.tryParse(value);
  return null;
}

DateTime? _asDateTime(Object? value) {
  if (value is DateTime) return value;
  if (value is String && value.isNotEmpty) return DateTime.tryParse(value);
  return null;
}
