import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/di/core_providers.dart';
import '../../../core/network/api_client.dart';

/// Punto GPS de la ruta recorrida.
class RoutePoint {
  const RoutePoint(this.lat, this.lng);

  final double lat;
  final double lng;
}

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
    this.cargoType = 'material',
    this.pickupLocation = '',
    this.pickupLat,
    this.pickupLng,
    this.checkedInAt,
    this.checkinMediaUrl,
    this.signatureDataUrl,
    this.deliveryMediaUrl,
    this.lastNote,
    this.distanceKm,
    this.durationMinutes,
    this.deliveredAt,
    this.breadcrumbs = const [],
    this.driverUserId,
  });

  factory LiveDispatch.fromJson(Map<String, dynamic> json) {
    return LiveDispatch(
      id: _asString(json['id']),
      code: _asString(json['code'] ?? json['dispatchCode']),
      projectName: _asString(json['projectName'] ?? json['project_name'] ?? json['destinationName']),
      driverName: _asString(json['driverName'] ?? json['driver_name']),
      driverUserId: (json['driverUserId'] ?? json['driver_user_id'])?.toString(),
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
      cargoType: _normalizeCargo(json['cargoType'] ?? json['cargo_type']),
      pickupLocation: _asString(json['pickupLocation'] ?? json['pickup_location']),
      pickupLat: _asDouble(json['pickupLat'] ?? json['pickup_lat']),
      pickupLng: _asDouble(json['pickupLng'] ?? json['pickup_lng']),
      checkedInAt: _asDateTime(json['checkedInAt'] ?? json['checked_in_at']),
      checkinMediaUrl: _nullableString(json['checkinMediaUrl'] ?? json['checkin_media_url']),
      signatureDataUrl: _nullableString(json['signatureDataUrl'] ?? json['signature_data_url']),
      deliveryMediaUrl: _nullableString(json['deliveryMediaUrl'] ?? json['delivery_media_url']),
      lastNote: _nullableString(json['lastNote'] ?? json['last_note']),
      distanceKm: _asDouble(json['distanceKm'] ?? json['distance_km']),
      durationMinutes: _asInt(json['durationMinutes'] ?? json['duration_minutes']),
      deliveredAt: _asDateTime(json['deliveredAt'] ?? json['delivered_at'] ?? json['completedAt']),
      breadcrumbs: _asBreadcrumbs(json['breadcrumbs'] ?? json['route'] ?? json['points']),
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
  final String cargoType;
  final String pickupLocation;
  final double? pickupLat;
  final double? pickupLng;
  final DateTime? checkedInAt;
  final String? checkinMediaUrl;
  final String? signatureDataUrl;
  final String? deliveryMediaUrl;
  final String? lastNote;
  final double? distanceKm;
  final int? durationMinutes;
  final DateTime? deliveredAt;
  final List<RoutePoint> breadcrumbs;

  bool get isScaffoldCargo => cargoType == 'andamio';

  bool get isCheckedIn => checkedInAt != null;

  bool get isCompleted {
    final normalized = status.toLowerCase();
    return normalized == 'entregado' ||
        normalized == 'delivered' ||
        normalized == 'completado' ||
        normalized == 'cancelado';
  }

  bool get hasCoordinates => lastLat != null && lastLng != null;

  /// Usuario de la app asignado como conductor (null = solo enlace público).
  final String? driverUserId;

  LiveDispatch copyWith({
    String? status,
    String? purpose,
    double? lastLat,
    double? lastLng,
    DateTime? lastPingAt,
    DateTime? checkedInAt,
    String? cargoType,
    String? pickupLocation,
    String? checkinMediaUrl,
    String? signatureDataUrl,
    String? deliveryMediaUrl,
    String? lastNote,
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
      cargoType: cargoType ?? this.cargoType,
      pickupLocation: pickupLocation ?? this.pickupLocation,
      pickupLat: pickupLat,
      pickupLng: pickupLng,
      checkedInAt: checkedInAt ?? this.checkedInAt,
      checkinMediaUrl: checkinMediaUrl ?? this.checkinMediaUrl,
      signatureDataUrl: signatureDataUrl ?? this.signatureDataUrl,
      deliveryMediaUrl: deliveryMediaUrl ?? this.deliveryMediaUrl,
      lastNote: lastNote ?? this.lastNote,
      distanceKm: distanceKm,
      durationMinutes: durationMinutes,
      deliveredAt: deliveredAt,
      breadcrumbs: breadcrumbs,
      driverUserId: driverUserId,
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
    String cargoType = 'andamio',
    String? pickupLocation,
  }) async {
    final json = await _api.post('/tracking/dispatches', {
      'projectName': projectName.trim(),
      'driverName': driverName.trim(),
      'driverType': driverType,
      'vehicle': vehicle.trim(),
      'purpose': purpose,
      'itemsSummary': itemsSummary.trim(),
      'slaMinutes': slaMinutes,
      'cargoType': cargoType,
      if (pickupLocation != null && pickupLocation.trim().isNotEmpty) 'pickupLocation': pickupLocation.trim(),
    });
    final payload = json['dispatch'] ?? json['item'] ?? json['data'] ?? json;
    return LiveDispatch.fromJson(payload as Map<String, dynamic>);
  }

  Future<LiveDispatch?> checkInDispatch(
    String token, {
    double? lat,
    double? lng,
    String? pickupLocation,
    String? cargoType,
    String? checkinMediaUrl,
    String? driverName,
  }) async {
    final body = <String, dynamic>{
      'lat': ?lat,
      'lng': ?lng,
      if (pickupLocation != null && pickupLocation.isNotEmpty) 'pickupLocation': pickupLocation,
      'cargoType': ?cargoType,
      'checkinMediaUrl': ?checkinMediaUrl,
      if (driverName != null && driverName.isNotEmpty) 'driverName': driverName,
    };
    final json = await _api.post('/tracking/public/${Uri.encodeComponent(token)}/checkin', body);
    final payload = json['dispatch'] ?? json['item'] ?? json['data'];
    if (payload is Map<String, dynamic>) return LiveDispatch.fromJson(payload);
    return null;
  }

  Future<LiveDispatch?> sendPing(
    String token, {
    double? lat,
    double? lng,
    double? accuracy,
    double? speedKmh,
    String? status,
    String? note,
    String? signatureDataUrl,
    String? deliveryMediaUrl,
  }) async {
    final body = <String, dynamic>{
      'lat': ?lat,
      'lng': ?lng,
      'accuracy': ?accuracy,
      'speedKmh': ?speedKmh,
      'status': ?status,
      if (note != null && note.trim().isNotEmpty) 'note': note.trim(),
      if (signatureDataUrl != null && signatureDataUrl.trim().isNotEmpty)
        'signatureDataUrl': signatureDataUrl.trim(),
      if (deliveryMediaUrl != null && deliveryMediaUrl.trim().isNotEmpty)
        'deliveryMediaUrl': deliveryMediaUrl.trim(),
    };
    final json = await _api.post('/tracking/public/${Uri.encodeComponent(token)}/ping', body);
    final payload = json['dispatch'] ?? json['item'] ?? json['data'];
    if (payload is Map<String, dynamic>) {
      return LiveDispatch.fromJson(payload);
    }
    return null;
  }

  Future<LiveDispatch?> completeDelivery(
    String token, {
    double? lat,
    double? lng,
    double? accuracy,
    String? receiverName,
    String? deliveryNotes,
    String? signatureDataUrl,
    String? deliveryMediaUrl,
  }) {
    final parts = <String>[
      if (receiverName != null && receiverName.trim().isNotEmpty) 'Recibe: ${receiverName.trim()}',
      if (deliveryNotes != null && deliveryNotes.trim().isNotEmpty) deliveryNotes.trim(),
    ];
    final combinedNote = parts.join(' · ');
    final safeNote = combinedNote.length > 500 ? combinedNote.substring(0, 500) : combinedNote;

    return sendPing(
      token,
      lat: lat,
      lng: lng,
      accuracy: accuracy,
      status: 'entregado',
      note: safeNote.isNotEmpty ? safeNote : null,
      signatureDataUrl: signatureDataUrl,
      deliveryMediaUrl: deliveryMediaUrl,
    );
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

String? _nullableString(Object? value) {
  final text = _asString(value);
  return text.isEmpty ? null : text;
}

String _normalizeCargo(Object? value) {
  final text = _asString(value).toLowerCase();
  return switch (text) {
    'andamio' || 'andamios' => 'andamio',
    'herramienta' || 'herramientas' => 'herramienta',
    'equipo' || 'equipos' => 'equipo',
    _ => 'material',
  };
}

List<RoutePoint> _asBreadcrumbs(Object? value) {
  if (value is! List<dynamic>) return const [];
  final out = <RoutePoint>[];
  for (final item in value) {
    double? lat;
    double? lng;
    if (item is Map) {
      lat = _asDouble(item['lat'] ?? item['latitude']);
      lng = _asDouble(item['lng'] ?? item['lon'] ?? item['longitude']);
    } else if (item is List && item.length >= 2) {
      lat = _asDouble(item[0]);
      lng = _asDouble(item[1]);
    }
    if (lat != null && lng != null) out.add(RoutePoint(lat, lng));
  }
  return out;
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
