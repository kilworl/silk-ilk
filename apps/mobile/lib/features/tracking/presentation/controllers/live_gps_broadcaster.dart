import 'dart:async';
import 'dart:io' show Platform;

import 'package:flutter/foundation.dart' show kIsWeb;
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:geolocator/geolocator.dart';

import '../../../../core/error/failure.dart';
import '../../data/tracking_repository.dart';

class LiveGpsBroadcastState {
  const LiveGpsBroadcastState({
    this.dispatchId,
    this.trackingToken,
    this.dispatchCode,
    this.sentPings = 0,
    this.lastSpeedKmh,
    this.lastAccuracy,
    this.lastLat,
    this.lastLng,
    this.lastPingAt,
    this.permissionBlocked = false,
    this.lastError,
  });

  final String? dispatchId;
  final String? trackingToken;
  final String? dispatchCode;
  final int sentPings;
  final double? lastSpeedKmh;
  final double? lastAccuracy;
  final double? lastLat;
  final double? lastLng;
  final DateTime? lastPingAt;
  final bool permissionBlocked;
  final String? lastError;

  bool get isActive => dispatchId != null && trackingToken != null;

  LiveGpsBroadcastState copyWith({
    String? dispatchId,
    String? trackingToken,
    String? dispatchCode,
    int? sentPings,
    double? lastSpeedKmh,
    double? lastAccuracy,
    double? lastLat,
    double? lastLng,
    DateTime? lastPingAt,
    bool? permissionBlocked,
    String? lastError,
    bool clearError = false,
  }) => LiveGpsBroadcastState(
    dispatchId: dispatchId ?? this.dispatchId,
    trackingToken: trackingToken ?? this.trackingToken,
    dispatchCode: dispatchCode ?? this.dispatchCode,
    sentPings: sentPings ?? this.sentPings,
    lastSpeedKmh: lastSpeedKmh ?? this.lastSpeedKmh,
    lastAccuracy: lastAccuracy ?? this.lastAccuracy,
    lastLat: lastLat ?? this.lastLat,
    lastLng: lastLng ?? this.lastLng,
    lastPingAt: lastPingAt ?? this.lastPingAt,
    permissionBlocked: permissionBlocked ?? this.permissionBlocked,
    lastError: clearError ? null : (lastError ?? this.lastError),
  );
}

/// Servicio global (a nivel de app) de transmisión GPS obligatoria en primer y segundo plano.
///
/// No se detiene al salir de la pantalla de despachos ni al minimizar/bloquear el celular:
/// solo se cierra cuando se confirma la entrega del despacho.
class LiveGpsBroadcaster extends Notifier<LiveGpsBroadcastState> {
  StreamSubscription<Position>? _subscription;
  Timer? _heartbeatTimer;
  bool _sendingPing = false;

  @override
  LiveGpsBroadcastState build() {
    ref.onDispose(() {
      unawaited(_subscription?.cancel());
      _heartbeatTimer?.cancel();
    });
    return const LiveGpsBroadcastState();
  }

  Future<bool> _ensureBackgroundLocationPermission() async {
    final enabled = await Geolocator.isLocationServiceEnabled();
    if (!enabled) {
      state = state.copyWith(
        permissionBlocked: true,
        lastError: 'Activa el GPS del celular para transmitir la ruta obligatoria.',
      );
      return false;
    }

    var permission = await Geolocator.checkPermission();
    if (permission == LocationPermission.denied) {
      permission = await Geolocator.requestPermission();
    }
    if (permission == LocationPermission.denied || permission == LocationPermission.deniedForever) {
      state = state.copyWith(
        permissionBlocked: true,
        lastError: 'Permite el acceso a ubicación ("Siempre") en Ajustes para el GPS en segundo plano.',
      );
      return false;
    }

    // En iOS/Android intentamos elevar a "Always" si el usuario solo dio "While in Use"
    // sin bloquear el inicio inmediato si el SO mantiene "whileInUse".
    if (permission == LocationPermission.whileInUse) {
      try {
        await Geolocator.requestPermission();
      } catch (_) {
        // Ignoramos si el SO no muestra el segundo prompt en este momento.
      }
    }

    state = state.copyWith(permissionBlocked: false, clearError: true);
    return true;
  }

  LocationSettings _buildBackgroundLocationSettings() {
    if (!kIsWeb && Platform.isIOS) {
      return AppleSettings(
        accuracy: LocationAccuracy.bestForNavigation,
        activityType: ActivityType.automotiveNavigation,
        distanceFilter: 10,
        pauseLocationUpdatesAutomatically: false,
        allowBackgroundLocationUpdates: true,
        showBackgroundLocationIndicator: true,
      );
    }
    if (!kIsWeb && Platform.isAndroid) {
      return AndroidSettings(
        accuracy: LocationAccuracy.high,
        distanceFilter: 10,
        intervalDuration: const Duration(seconds: 10),
        foregroundNotificationConfig: const ForegroundNotificationConfig(
          notificationTitle: 'SILK · Ruta en vivo obligatoria',
          notificationText: 'Transmitiendo ubicación GPS del despacho en segundo plano…',
          enableWakeLock: true,
        ),
      );
    }
    return const LocationSettings(accuracy: LocationAccuracy.high, distanceFilter: 10);
  }

  /// Inicia (o mantiene) la transmisión GPS obligatoria para un despacho con check-in.
  Future<bool> startMandatory(LiveDispatch dispatch) async {
    if (dispatch.isCompleted || dispatch.trackingToken.isEmpty) return false;
    if (state.dispatchId == dispatch.id && _subscription != null) {
      return true;
    }

    final allowed = await _ensureBackgroundLocationPermission();
    if (!allowed) return false;

    await _subscription?.cancel();
    _subscription = null;
    _heartbeatTimer?.cancel();
    _heartbeatTimer = null;

    final code = dispatch.code.isNotEmpty ? dispatch.code : dispatch.projectName;
    state = LiveGpsBroadcastState(
      dispatchId: dispatch.id,
      trackingToken: dispatch.trackingToken,
      dispatchCode: code,
      sentPings: state.dispatchId == dispatch.id ? state.sentPings : 0,
      lastLat: dispatch.lastLat,
      lastLng: dispatch.lastLng,
      lastPingAt: dispatch.lastPingAt,
    );

    // Ping inmediato para que aparezca "En ruta" sin esperar desplazamiento.
    unawaited(_sendCurrentPositionOnce(dispatch.id, dispatch.trackingToken));

    _subscription = Geolocator.getPositionStream(locationSettings: _buildBackgroundLocationSettings()).listen(
      (position) {
        unawaited(_pushPosition(dispatch.id, dispatch.trackingToken, position));
      },
      onError: (Object err) {
        state = state.copyWith(lastError: 'Señal GPS interrumpida: $err');
      },
    );

    // Heartbeat de respaldo cada 25 s cuando el vehículo está detenido en tráfico.
    _heartbeatTimer = Timer.periodic(const Duration(seconds: 25), (_) {
      if (state.dispatchId == dispatch.id && state.trackingToken != null) {
        unawaited(_sendCurrentPositionOnce(dispatch.id, state.trackingToken!));
      }
    });

    return true;
  }

  Future<void> _sendCurrentPositionOnce(String dispatchId, String token) async {
    if (state.dispatchId != dispatchId) return;
    try {
      final position = await Geolocator.getCurrentPosition(
        locationSettings: const LocationSettings(
          accuracy: LocationAccuracy.high,
          timeLimit: Duration(seconds: 12),
        ),
      );
      await _pushPosition(dispatchId, token, position);
    } catch (_) {
      // El stream continuo reintentará al recuperar fijación GPS.
    }
  }

  Future<void> _pushPosition(String dispatchId, String token, Position position) async {
    if (state.dispatchId != dispatchId || _sendingPing) return;
    _sendingPing = true;
    try {
      final speedKmh = position.speed >= 0 ? position.speed * 3.6 : null;
      await ref
          .read(trackingRepositoryProvider)
          .sendPing(
            token,
            lat: position.latitude,
            lng: position.longitude,
            accuracy: position.accuracy,
            speedKmh: speedKmh,
            status: 'en_ruta',
          );
      if (state.dispatchId != dispatchId) return;
      state = state.copyWith(
        sentPings: state.sentPings + 1,
        lastSpeedKmh: speedKmh,
        lastAccuracy: position.accuracy,
        lastLat: position.latitude,
        lastLng: position.longitude,
        lastPingAt: DateTime.now(),
        clearError: true,
      );
    } catch (e) {
      if (state.dispatchId != dispatchId) return;
      state = state.copyWith(
        lastError: humanizeError(
          e,
          fallback: 'Sin señal para enviar ubicación. Seguirá reintentando automáticamente.',
        ),
      );
    } finally {
      _sendingPing = false;
    }
  }

  /// Solo se llama cuando el despacho queda confirmado como ENTREGADO.
  Future<void> stopForCompletedDispatch(String dispatchId) async {
    if (state.dispatchId != dispatchId) return;
    await _subscription?.cancel();
    _subscription = null;
    _heartbeatTimer?.cancel();
    _heartbeatTimer = null;
    state = const LiveGpsBroadcastState();
  }
}

final liveGpsBroadcasterProvider = NotifierProvider<LiveGpsBroadcaster, LiveGpsBroadcastState>(
  LiveGpsBroadcaster.new,
);
