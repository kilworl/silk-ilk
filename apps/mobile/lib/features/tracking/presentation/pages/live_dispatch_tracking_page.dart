import 'dart:async';

import 'package:flutter_animate/flutter_animate.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:geolocator/geolocator.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

import '../../../../core/error/failure.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../core/utils/formatters.dart';
import '../../../../core/widgets/silk_card.dart';
import '../../../auth/presentation/controllers/auth_controller.dart';
import '../../data/tracking_repository.dart';

/// Despachos en vivo y transmisión GPS en tiempo real para bodegueros y conductores.
class LiveDispatchTrackingPage extends ConsumerStatefulWidget {
  const LiveDispatchTrackingPage({super.key});

  @override
  ConsumerState<LiveDispatchTrackingPage> createState() => _LiveDispatchTrackingPageState();
}

class _LiveDispatchTrackingPageState extends ConsumerState<LiveDispatchTrackingPage> {
  static const _refreshInterval = Duration(seconds: 6);

  List<LiveDispatch> _dispatches = const [];
  bool _loading = true;
  bool _refreshing = false;
  String? _error;

  Timer? _refreshTimer;
  StreamSubscription<Position>? _gpsSubscription;
  String? _streamingDispatchId;
  String? _streamingDispatchCode;
  int _sentPings = 0;
  double? _lastSpeedKmh;
  double? _lastAccuracy;
  bool _sendingPing = false;
  final Set<String> _markingDelivered = <String>{};

  @override
  void initState() {
    super.initState();
    unawaited(_loadDispatches(initial: true));
    _refreshTimer = Timer.periodic(_refreshInterval, (_) {
      unawaited(_loadDispatches());
    });
  }

  @override
  void dispose() {
    _refreshTimer?.cancel();
    unawaited(_gpsSubscription?.cancel());
    super.dispose();
  }

  Future<void> _loadDispatches({bool initial = false}) async {
    if (_refreshing && !initial) return;
    _refreshing = true;
    try {
      final repo = ref.read(trackingRepositoryProvider);
      final items = await repo.listDispatches();
      if (!mounted) return;
      setState(() {
        _dispatches = items;
        _loading = false;
        _error = null;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _loading = false;
        _error = e.toString();
      });
    } finally {
      _refreshing = false;
    }
  }

  Future<bool> _ensureLocationPermission() async {
    final serviceEnabled = await Geolocator.isLocationServiceEnabled();
    if (!serviceEnabled) {
      _showSnack('Activa el GPS del dispositivo para transmitir ubicación en vivo.', isError: true);
      return false;
    }

    var permission = await Geolocator.checkPermission();
    if (permission == LocationPermission.denied) {
      permission = await Geolocator.requestPermission();
    }

    if (permission == LocationPermission.denied) {
      _showSnack('Permiso de ubicación denegado. Concédelo para compartir GPS.', isError: true);
      return false;
    }

    if (permission == LocationPermission.deniedForever) {
      _showSnack(
        'Permiso de ubicación bloqueado permanentemente. Habilítalo en ajustes.',
        isError: true,
        actionLabel: 'Ajustes',
        onAction: () => unawaited(Geolocator.openAppSettings()),
      );
      return false;
    }

    return true;
  }

  Future<void> _toggleGpsStream(LiveDispatch dispatch) async {
    if (_streamingDispatchId == dispatch.id) {
      await _stopGpsStream(notify: true);
      return;
    }

    if (dispatch.trackingToken.isEmpty) {
      _showSnack('Este despacho aún no tiene enlace de seguimiento activo.', isError: true);
      return;
    }

    final allowed = await _ensureLocationPermission();
    if (!allowed || !mounted) return;

    await _stopGpsStream(notify: false);

    setState(() {
      _streamingDispatchId = dispatch.id;
      _streamingDispatchCode = dispatch.code.isNotEmpty ? dispatch.code : dispatch.projectName;
      _sentPings = 0;
      _lastSpeedKmh = null;
      _lastAccuracy = null;
    });

    _showSnack('Transmitiendo GPS en vivo para $_streamingDispatchCode.');

    // Envío inicial inmediato para confirmar señal sin esperar movimiento.
    unawaited(_sendCurrentPositionOnce(dispatch));

    const settings = LocationSettings(accuracy: LocationAccuracy.high, distanceFilter: 5);

    _gpsSubscription = Geolocator.getPositionStream(locationSettings: settings).listen(
      (position) {
        unawaited(_pushPosition(dispatch, position));
      },
      onError: (Object err) {
        if (!mounted) return;
        _showSnack('Error en señal GPS: $err', isError: true);
      },
    );
  }

  Future<void> _sendCurrentPositionOnce(LiveDispatch dispatch) async {
    try {
      final position = await Geolocator.getCurrentPosition(
        locationSettings: const LocationSettings(
          accuracy: LocationAccuracy.high,
          timeLimit: Duration(seconds: 10),
        ),
      );
      await _pushPosition(dispatch, position);
    } catch (_) {
      // El stream continuo seguirá intentando al obtener fijación satelital.
    }
  }

  Future<void> _pushPosition(LiveDispatch dispatch, Position position) async {
    if (!mounted || _streamingDispatchId != dispatch.id || _sendingPing) return;
    _sendingPing = true;
    try {
      final speedKmh = position.speed >= 0 ? position.speed * 3.6 : null;
      final repo = ref.read(trackingRepositoryProvider);
      final updated = await repo.sendPing(
        dispatch.trackingToken,
        lat: position.latitude,
        lng: position.longitude,
        accuracy: position.accuracy,
        speedKmh: speedKmh,
        status: 'en_ruta',
      );
      if (!mounted || _streamingDispatchId != dispatch.id) return;
      setState(() {
        _sentPings++;
        _lastSpeedKmh = speedKmh;
        _lastAccuracy = position.accuracy;
        _dispatches = _dispatches.map((item) {
          if (item.id != dispatch.id) return item;
          return updated ??
              item.copyWith(
                status: 'en_ruta',
                lastLat: position.latitude,
                lastLng: position.longitude,
                lastPingAt: DateTime.now(),
              );
        }).toList();
      });
    } catch (e) {
      if (!mounted) return;
      _showSnack(
        humanizeError(
          e,
          fallback: 'No pudimos enviar tu ubicación ahora. Revisa tu señal e intenta de nuevo.',
        ),
        isError: true,
      );
    } finally {
      _sendingPing = false;
    }
  }

  Future<void> _stopGpsStream({required bool notify}) async {
    await _gpsSubscription?.cancel();
    _gpsSubscription = null;
    if (!mounted) return;
    final wasStreaming = _streamingDispatchId != null;
    setState(() {
      _streamingDispatchId = null;
      _streamingDispatchCode = null;
    });
    if (notify && wasStreaming) {
      _showSnack('Transmisión GPS detenida.');
    }
  }

  Future<void> _markDelivered(LiveDispatch dispatch) async {
    if (_markingDelivered.contains(dispatch.id)) return;
    if (dispatch.trackingToken.isEmpty) {
      _showSnack('Este despacho aún no tiene enlace de seguimiento activo.', isError: true);
      return;
    }

    if (_streamingDispatchId == dispatch.id) {
      await _stopGpsStream(notify: false);
    }

    setState(() => _markingDelivered.add(dispatch.id));
    try {
      final repo = ref.read(trackingRepositoryProvider);
      await repo.sendPing(dispatch.trackingToken, status: 'entregado');
      if (!mounted) return;
      _showSnack('Despacho marcado como entregado.');
      await _loadDispatches();
    } catch (e) {
      if (!mounted) return;
      _showSnack(
        humanizeError(e, fallback: 'No pudimos marcar el despacho como entregado. Intenta de nuevo.'),
        isError: true,
      );
    } finally {
      if (mounted) {
        setState(() => _markingDelivered.remove(dispatch.id));
      }
    }
  }

  Future<void> _openCreateDispatchSheet() async {
    final user = ref.read(authControllerProvider).value?.user;
    final created = await showModalBottomSheet<LiveDispatch>(
      context: context,
      isScrollControlled: true,
      useSafeArea: true,
      showDragHandle: true,
      backgroundColor: Colors.white,
      shape: const RoundedRectangleBorder(borderRadius: BorderRadius.vertical(top: Radius.circular(24))),
      builder: (_) => _CreateDispatchSheet(defaultDriverName: user?.name ?? ''),
    );

    if (created != null && mounted) {
      _showSnack('Despacho ${created.code.isNotEmpty ? created.code : created.projectName} creado.');
      await _loadDispatches();
    }
  }

  void _showSnack(String message, {bool isError = false, String? actionLabel, VoidCallback? onAction}) {
    if (!mounted) return;
    ScaffoldMessenger.of(context)
      ..hideCurrentSnackBar()
      ..showSnackBar(
        SnackBar(
          content: Text(message),
          backgroundColor: isError ? SilkColors.danger : SilkColors.ink,
          behavior: SnackBarBehavior.floating,
          action: actionLabel != null && onAction != null
              ? SnackBarAction(label: actionLabel, textColor: Colors.white, onPressed: onAction)
              : null,
        ),
      );
  }

  @override
  Widget build(BuildContext context) {
    final active = _dispatches.where((d) => !d.isCompleted).toList();
    final completed = _dispatches.where((d) => d.isCompleted).toList();

    return Scaffold(
      appBar: AppBar(
        title: const Text('Despachos en vivo'),
        actions: [
          IconButton(
            tooltip: 'Actualizar ahora',
            onPressed: () => unawaited(_loadDispatches()),
            icon: const Icon(LucideIcons.refreshCw, size: 20),
          ),
        ],
      ),
      floatingActionButton: FloatingActionButton.extended(
        key: const Key('new-dispatch-fab'),
        onPressed: _openCreateDispatchSheet,
        backgroundColor: SilkColors.primary,
        foregroundColor: Colors.white,
        icon: const Icon(LucideIcons.plus),
        label: const Text('Nuevo despacho'),
      ),
      body: SafeArea(
        child: RefreshIndicator(onRefresh: _loadDispatches, child: _buildBody(active, completed)),
      ),
    );
  }

  Widget _buildBody(List<LiveDispatch> active, List<LiveDispatch> completed) {
    if (_loading) {
      return const Center(child: CircularProgressIndicator());
    }

    if (_error != null && _dispatches.isEmpty) {
      return ListView(
        padding: const EdgeInsets.all(20),
        children: [
          SilkCard(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                const Icon(LucideIcons.wifiOff, size: 36, color: SilkColors.danger),
                const SizedBox(height: 12),
                const Text(
                  'No se pudieron cargar los despachos',
                  textAlign: TextAlign.center,
                  style: TextStyle(fontSize: 16, fontWeight: FontWeight.w700),
                ),
                const SizedBox(height: 6),
                Text(
                  _error!,
                  textAlign: TextAlign.center,
                  style: const TextStyle(color: SilkColors.muted, fontSize: 13),
                ),
                const SizedBox(height: 16),
                FilledButton.icon(
                  onPressed: () => unawaited(_loadDispatches(initial: true)),
                  icon: const Icon(LucideIcons.refreshCw, size: 18),
                  label: const Text('Reintentar'),
                ),
              ],
            ),
          ),
        ],
      );
    }

    return ListView(
      padding: const EdgeInsets.fromLTRB(20, 8, 20, 96),
      children: [
        _DriverGpsGuideCard(isBroadcasting: _streamingDispatchId != null, activeCode: _streamingDispatchCode),
        const SizedBox(height: 12),
        if (_streamingDispatchId != null) ...[
          _LiveTransmissionBanner(
            code: _streamingDispatchCode ?? 'Despacho',
            sentPings: _sentPings,
            accuracyMeters: _lastAccuracy,
            speedKmh: _lastSpeedKmh,
            onStop: () => unawaited(_stopGpsStream(notify: true)),
          ),
          const SizedBox(height: 14),
        ],
        Row(
          children: [
            const Icon(LucideIcons.radio, size: 16, color: SilkColors.primary),
            const SizedBox(width: 6),
            Text(
              'Despachos activos (${active.length})',
              style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w700),
            ),
            const Spacer(),
            const Text('Auto · 6s', style: TextStyle(fontSize: 12, color: SilkColors.muted)),
          ],
        ),
        const SizedBox(height: 10),
        if (active.isEmpty)
          SilkCard(
            child: Column(
              children: [
                Container(
                  padding: const EdgeInsets.all(14),
                  decoration: BoxDecoration(
                    color: SilkColors.primary.withValues(alpha: 0.10),
                    shape: BoxShape.circle,
                  ),
                  child: const Icon(LucideIcons.truck, size: 28, color: SilkColors.primary),
                ),
                const SizedBox(height: 12),
                const Text(
                  'Sin despachos activos',
                  style: TextStyle(fontSize: 16, fontWeight: FontWeight.w700),
                ),
                const SizedBox(height: 4),
                const Text(
                  'Crea un despacho a Mamonal para iniciar el rastreo GPS en vivo.',
                  textAlign: TextAlign.center,
                  style: TextStyle(color: SilkColors.muted, fontSize: 13),
                ),
                const SizedBox(height: 16),
                FilledButton.icon(
                  onPressed: _openCreateDispatchSheet,
                  icon: const Icon(LucideIcons.plus, size: 18),
                  label: const Text('Crear despacho'),
                ),
              ],
            ),
          )
        else
          for (final dispatch in active) ...[
            _DispatchCard(
              dispatch: dispatch,
              isStreaming: _streamingDispatchId == dispatch.id,
              isMarkingDelivered: _markingDelivered.contains(dispatch.id),
              onToggleGps: () => unawaited(_toggleGpsStream(dispatch)),
              onMarkDelivered: () => unawaited(_markDelivered(dispatch)),
            ),
            const SizedBox(height: 12),
          ],
        if (completed.isNotEmpty) ...[
          const SizedBox(height: 12),
          Text(
            'Finalizados recientes (${completed.length})',
            style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w700, color: SilkColors.muted),
          ),
          const SizedBox(height: 10),
          for (final dispatch in completed) ...[
            _DispatchCard(
              dispatch: dispatch,
              isStreaming: false,
              isMarkingDelivered: false,
              onToggleGps: null,
              onMarkDelivered: null,
            ),
            const SizedBox(height: 10),
          ],
        ],
      ],
    );
  }
}

class _DriverGpsGuideCard extends StatelessWidget {
  const _DriverGpsGuideCard({required this.isBroadcasting, this.activeCode});

  final bool isBroadcasting;
  final String? activeCode;

  @override
  Widget build(BuildContext context) {
    final accent = isBroadcasting ? SilkColors.success : SilkColors.primary;
    return Container(
      key: const Key('driver-gps-guide-card'),
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: accent.withValues(alpha: 0.08),
        borderRadius: BorderRadius.circular(18),
        border: Border.all(color: accent.withValues(alpha: 0.32)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              if (isBroadcasting)
                Container(
                      width: 11,
                      height: 11,
                      decoration: const BoxDecoration(color: SilkColors.success, shape: BoxShape.circle),
                    )
                    .animate(onPlay: (controller) => controller.repeat(reverse: true))
                    .scale(begin: const Offset(0.85, 0.85), end: const Offset(1.35, 1.35), duration: 850.ms)
                    .fade(begin: 1.0, end: 0.45, duration: 850.ms)
              else
                Icon(LucideIcons.navigation, size: 17, color: accent),
              const SizedBox(width: 8),
              Expanded(
                child: Text(
                  isBroadcasting
                      ? 'Modo Conductor / GPS · EN VIVO${activeCode != null ? ' ($activeCode)' : ''}'
                      : 'Modo Conductor / GPS',
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: TextStyle(
                    fontSize: 14,
                    fontWeight: FontWeight.w800,
                    color: isBroadcasting ? const Color(0xFF14532D) : SilkColors.ink,
                  ),
                ),
              ),
              if (isBroadcasting)
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                  decoration: BoxDecoration(
                    color: SilkColors.success,
                    borderRadius: BorderRadius.circular(999),
                  ),
                  child: const Text(
                    'EN VIVO',
                    style: TextStyle(fontSize: 10, fontWeight: FontWeight.w800, color: Colors.white),
                  ),
                ),
            ],
          ),
          const SizedBox(height: 6),
          const Text(
            'Paso 1: Elige o crea tu envío · Paso 2: Toca Transmitir GPS · Paso 3: Marca Entregado al llegar',
            style: TextStyle(fontSize: 12, color: SilkColors.ink, height: 1.35),
          ),
        ],
      ),
    );
  }
}

class _LiveTransmissionBanner extends StatelessWidget {
  const _LiveTransmissionBanner({
    required this.code,
    required this.sentPings,
    required this.onStop,
    this.accuracyMeters,
    this.speedKmh,
  });

  final String code;
  final int sentPings;
  final double? accuracyMeters;
  final double? speedKmh;
  final VoidCallback onStop;

  @override
  Widget build(BuildContext context) {
    final details = <String>[
      '$sentPings ${sentPings == 1 ? 'ping' : 'pings'}',
      if (speedKmh != null) '${speedKmh!.toStringAsFixed(0)} km/h',
      if (accuracyMeters != null) '±${accuracyMeters!.toStringAsFixed(0)} m',
    ].join(' · ');

    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: SilkColors.success.withValues(alpha: 0.12),
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: SilkColors.success.withValues(alpha: 0.45)),
      ),
      child: Row(
        children: [
          Container(
            padding: const EdgeInsets.all(8),
            decoration: const BoxDecoration(color: SilkColors.success, shape: BoxShape.circle),
            child: const Icon(LucideIcons.navigation, color: Colors.white, size: 16),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  'GPS en vivo · $code',
                  style: const TextStyle(fontWeight: FontWeight.w700, color: Color(0xFF14532D)),
                ),
                Text(details, style: const TextStyle(fontSize: 12, color: Color(0xFF166534))),
              ],
            ),
          ),
          TextButton(
            onPressed: onStop,
            style: TextButton.styleFrom(
              foregroundColor: SilkColors.danger,
              padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
            ),
            child: const Text('Detener', style: TextStyle(fontWeight: FontWeight.w700)),
          ),
        ],
      ),
    );
  }
}

class _DispatchCard extends StatelessWidget {
  const _DispatchCard({
    required this.dispatch,
    required this.isStreaming,
    required this.isMarkingDelivered,
    required this.onToggleGps,
    required this.onMarkDelivered,
  });

  final LiveDispatch dispatch;
  final bool isStreaming;
  final bool isMarkingDelivered;
  final VoidCallback? onToggleGps;
  final VoidCallback? onMarkDelivered;

  @override
  Widget build(BuildContext context) {
    final elapsedMinutes = DateTime.now().difference(dispatch.createdAt).inMinutes.clamp(0, 99999);
    final slaTarget = dispatch.slaMinutes > 0 ? dispatch.slaMinutes : 60;
    final slaRatio = elapsedMinutes / slaTarget;
    final slaColor = dispatch.isCompleted
        ? SilkColors.success
        : slaRatio > 1.0
        ? SilkColors.danger
        : slaRatio >= 0.75
        ? SilkColors.warning
        : SilkColors.success;

    final statusVisual = _statusVisual(dispatch.status);

    return SilkCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    if (dispatch.code.isNotEmpty)
                      Text(
                        dispatch.code,
                        style: const TextStyle(
                          fontSize: 12,
                          fontWeight: FontWeight.w700,
                          color: SilkColors.primary,
                        ),
                      ),
                    Text(
                      dispatch.projectName.isNotEmpty ? dispatch.projectName : 'Frente Mamonal',
                      style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w700),
                    ),
                  ],
                ),
              ),
              const SizedBox(width: 8),
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
                decoration: BoxDecoration(
                  color: statusVisual.color.withValues(alpha: 0.14),
                  borderRadius: BorderRadius.circular(999),
                ),
                child: Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Icon(statusVisual.icon, size: 13, color: statusVisual.color),
                    const SizedBox(width: 5),
                    Text(
                      statusVisual.label,
                      style: TextStyle(fontSize: 12, fontWeight: FontWeight.w700, color: statusVisual.color),
                    ),
                  ],
                ),
              ),
            ],
          ),
          const SizedBox(height: 10),
          Wrap(
            spacing: 12,
            runSpacing: 6,
            crossAxisAlignment: WrapCrossAlignment.center,
            children: [
              _PurposePill(purpose: dispatch.purpose),
              _InfoChip(
                icon: LucideIcons.user,
                text:
                    '${dispatch.driverName.isNotEmpty ? dispatch.driverName : 'Sin asignar'} · ${dispatch.driverType}',
              ),
              if (dispatch.vehicle.isNotEmpty)
                _InfoChip(icon: LucideIcons.truck, text: _vehicleLabel(dispatch.vehicle)),
            ],
          ),
          if (dispatch.itemsSummary.isNotEmpty) ...[
            const SizedBox(height: 8),
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 8),
              decoration: BoxDecoration(
                color: SilkColors.background,
                borderRadius: BorderRadius.circular(10),
              ),
              child: Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const Icon(LucideIcons.package, size: 15, color: SilkColors.muted),
                  const SizedBox(width: 8),
                  Expanded(child: Text(dispatch.itemsSummary, style: const TextStyle(fontSize: 13))),
                ],
              ),
            ),
          ],
          const SizedBox(height: 12),
          Row(
            children: [
              Expanded(
                child: _MetricTile(
                  icon: LucideIcons.clock,
                  iconColor: slaColor,
                  label: 'SLA transcurrido',
                  value: '$elapsedMinutes / $slaTarget min',
                  valueColor: slaColor,
                ),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: _MetricTile(
                  icon: LucideIcons.mapPin,
                  iconColor: dispatch.hasCoordinates ? SilkColors.primary : SilkColors.muted,
                  label: dispatch.lastPingAt != null
                      ? 'Ping · ${_relativePing(dispatch.lastPingAt!)}'
                      : 'Último GPS',
                  value: dispatch.hasCoordinates
                      ? '${dispatch.lastLat!.toStringAsFixed(4)}, ${dispatch.lastLng!.toStringAsFixed(4)}'
                      : 'Sin señal aún',
                ),
              ),
            ],
          ),
          if (!dispatch.isCompleted) ...[
            const SizedBox(height: 14),
            FilledButton.icon(
              onPressed: onToggleGps,
              style: FilledButton.styleFrom(
                backgroundColor: isStreaming ? SilkColors.danger : SilkColors.primary,
                minimumSize: const Size.fromHeight(48),
              ),
              icon: Icon(isStreaming ? LucideIcons.square : LucideIcons.navigation, size: 18),
              label: Text(
                isStreaming ? 'Detener GPS' : 'Transmitir GPS en vivo',
                style: const TextStyle(fontSize: 15),
              ),
            ),
            const SizedBox(height: 8),
            OutlinedButton.icon(
              onPressed: isMarkingDelivered ? null : onMarkDelivered,
              style: OutlinedButton.styleFrom(
                minimumSize: const Size.fromHeight(46),
                foregroundColor: SilkColors.success,
                side: const BorderSide(color: SilkColors.success),
              ),
              icon: isMarkingDelivered
                  ? const SizedBox(width: 16, height: 16, child: CircularProgressIndicator(strokeWidth: 2))
                  : const Icon(LucideIcons.circleCheck, size: 18),
              label: const Text('Marcar entregado', style: TextStyle(fontWeight: FontWeight.w600)),
            ),
          ] else if (dispatch.lastPingAt != null) ...[
            const SizedBox(height: 8),
            Text(
              'Última actualización: ${formatDateTime(dispatch.lastPingAt)}',
              style: const TextStyle(fontSize: 12, color: SilkColors.muted),
            ),
          ],
        ],
      ),
    );
  }
}

class _InfoChip extends StatelessWidget {
  const _InfoChip({required this.icon, required this.text});

  final IconData icon;
  final String text;

  @override
  Widget build(BuildContext context) {
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        Icon(icon, size: 14, color: SilkColors.muted),
        const SizedBox(width: 5),
        Text(
          text,
          style: const TextStyle(fontSize: 13, color: SilkColors.ink, fontWeight: FontWeight.w500),
        ),
      ],
    );
  }
}

class _MetricTile extends StatelessWidget {
  const _MetricTile({
    required this.icon,
    required this.iconColor,
    required this.label,
    required this.value,
    this.valueColor,
  });

  final IconData icon;
  final Color iconColor;
  final String label;
  final String value;
  final Color? valueColor;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(10),
      decoration: BoxDecoration(color: SilkColors.background, borderRadius: BorderRadius.circular(12)),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Icon(icon, size: 13, color: iconColor),
              const SizedBox(width: 4),
              Expanded(
                child: Text(
                  label,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(fontSize: 11, color: SilkColors.muted),
                ),
              ),
            ],
          ),
          const SizedBox(height: 4),
          Text(
            value,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: TextStyle(fontSize: 13, fontWeight: FontWeight.w700, color: valueColor ?? SilkColors.ink),
          ),
        ],
      ),
    );
  }
}

class _CreateDispatchSheet extends ConsumerStatefulWidget {
  const _CreateDispatchSheet({required this.defaultDriverName});

  final String defaultDriverName;

  @override
  ConsumerState<_CreateDispatchSheet> createState() => _CreateDispatchSheetState();
}

class _CreateDispatchSheetState extends ConsumerState<_CreateDispatchSheet> {
  static const _mamonalFronts = <String>[
    'Reficar · Mamonal',
    'Yara · Mamonal',
    'Esenttia · Mamonal',
    'Contecar · Zona Industrial',
  ];

  static const _vehicles = <({String value, String label})>[
    (value: 'camioneta', label: 'Camioneta'),
    (value: 'moto', label: 'Moto'),
    (value: 'camion_grua', label: 'Camión grúa'),
    (value: 'cama_baja', label: 'Cama baja'),
  ];

  static const _driverTypes = <({String value, String label})>[
    (value: 'bodeguero', label: 'Bodeguero'),
    (value: 'interno', label: 'Conductor interno'),
    (value: 'externo', label: 'Externo'),
  ];

  static const _purposes = <({String value, String label, IconData icon})>[
    (value: 'traslado', label: 'Traslado', icon: LucideIcons.truck),
    (value: 'mantenimiento', label: 'Mantenimiento', icon: LucideIcons.wrench),
    (value: 'compra', label: 'Compra', icon: LucideIcons.shoppingBag),
    (value: 'entrega', label: 'Entrega', icon: LucideIcons.packageCheck),
  ];

  final _formKey = GlobalKey<FormState>();
  final _projectController = TextEditingController();
  late final TextEditingController _driverController;
  final _itemsController = TextEditingController();

  String _purpose = 'traslado';
  String _vehicle = 'camioneta';
  String _driverType = 'bodeguero';
  int _slaMinutes = 60;
  bool _submitting = false;
  String? _submitError;

  @override
  void initState() {
    super.initState();
    _driverController = TextEditingController(text: widget.defaultDriverName);
  }

  @override
  void dispose() {
    _projectController.dispose();
    _driverController.dispose();
    _itemsController.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    if (!(_formKey.currentState?.validate() ?? false)) return;
    setState(() {
      _submitting = true;
      _submitError = null;
    });
    try {
      final repo = ref.read(trackingRepositoryProvider);
      final created = await repo.createDispatch(
        projectName: _projectController.text,
        driverName: _driverController.text,
        driverType: _driverType,
        vehicle: _vehicle,
        purpose: _purpose,
        itemsSummary: _itemsController.text,
        slaMinutes: _slaMinutes,
      );
      if (!mounted) return;
      Navigator.of(context).pop(created);
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _submitting = false;
        _submitError = e.toString();
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final bottomInset = MediaQuery.of(context).viewInsets.bottom;

    return SingleChildScrollView(
      padding: EdgeInsets.fromLTRB(20, 4, 20, 24 + bottomInset),
      child: Form(
        key: _formKey,
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            const Text('Nuevo despacho en vivo', style: TextStyle(fontSize: 18, fontWeight: FontWeight.w700)),
            const SizedBox(height: 4),
            const Text(
              'Registra la salida desde bodega hacia un frente de Mamonal.',
              style: TextStyle(color: SilkColors.muted, fontSize: 13),
            ),
            const SizedBox(height: 16),
            const Text('Motivo del viaje', style: TextStyle(fontSize: 13, fontWeight: FontWeight.w700)),
            const SizedBox(height: 8),
            Wrap(
              spacing: 8,
              runSpacing: 8,
              children: [
                for (final item in _purposes)
                  ChoiceChip(
                    avatar: Icon(
                      item.icon,
                      size: 16,
                      color: _purpose == item.value ? SilkColors.primary : SilkColors.muted,
                    ),
                    label: Text(
                      item.label,
                      style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w600),
                    ),
                    padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 8),
                    selected: _purpose == item.value,
                    onSelected: (_) => setState(() => _purpose = item.value),
                  ),
              ],
            ),
            const SizedBox(height: 14),
            TextFormField(
              controller: _projectController,
              textInputAction: TextInputAction.next,
              decoration: const InputDecoration(
                labelText: 'Frente de obra (Mamonal)',
                hintText: 'Ej. Reficar · Planta Olefinas',
                prefixIcon: Icon(LucideIcons.mapPin, size: 18),
              ),
              validator: (v) => v == null || v.trim().isEmpty ? 'Ingresa el frente' : null,
            ),
            const SizedBox(height: 8),
            Wrap(
              spacing: 6,
              runSpacing: 4,
              children: [
                for (final front in _mamonalFronts)
                  ActionChip(
                    label: Text(front, style: const TextStyle(fontSize: 12)),
                    onPressed: () => _projectController.text = front,
                  ),
              ],
            ),
            const SizedBox(height: 14),
            TextFormField(
              controller: _driverController,
              textInputAction: TextInputAction.next,
              decoration: const InputDecoration(
                labelText: 'Conductor / Bodeguero',
                hintText: 'Nombre completo',
                prefixIcon: Icon(LucideIcons.user, size: 18),
              ),
              validator: (v) => v == null || v.trim().isEmpty ? 'Ingresa el conductor' : null,
            ),
            const SizedBox(height: 10),
            Wrap(
              spacing: 8,
              runSpacing: 6,
              children: [
                for (final type in _driverTypes)
                  ChoiceChip(
                    label: Text(type.label),
                    selected: _driverType == type.value,
                    onSelected: (_) => setState(() => _driverType = type.value),
                  ),
              ],
            ),
            const SizedBox(height: 14),
            const Text('Vehículo', style: TextStyle(fontSize: 13, fontWeight: FontWeight.w600)),
            const SizedBox(height: 6),
            Wrap(
              spacing: 8,
              runSpacing: 6,
              children: [
                for (final item in _vehicles)
                  ChoiceChip(
                    label: Text(item.label),
                    selected: _vehicle == item.value,
                    onSelected: (_) => setState(() => _vehicle = item.value),
                  ),
              ],
            ),
            const SizedBox(height: 14),
            TextFormField(
              controller: _itemsController,
              maxLines: 2,
              textInputAction: TextInputAction.done,
              decoration: const InputDecoration(
                labelText: 'Materiales / herramientas',
                hintText: 'Ej. 2 pulidoras Bosch, 12 cuerpos de andamio',
                prefixIcon: Icon(LucideIcons.package, size: 18),
              ),
              validator: (v) =>
                  v == null || v.trim().isEmpty ? 'Describe los materiales o herramientas' : null,
            ),
            const SizedBox(height: 12),
            const Text('Meta SLA:', style: TextStyle(fontSize: 13, fontWeight: FontWeight.w600)),
            const SizedBox(height: 6),
            Wrap(
              spacing: 8,
              runSpacing: 6,
              children: [
                for (final minutes in const [30, 45, 60, 90])
                  ChoiceChip(
                    label: Text('$minutes min'),
                    selected: _slaMinutes == minutes,
                    onSelected: (_) => setState(() => _slaMinutes = minutes),
                  ),
              ],
            ),
            if (_submitError != null) ...[
              const SizedBox(height: 12),
              Text(_submitError!, style: const TextStyle(color: SilkColors.danger, fontSize: 13)),
            ],
            const SizedBox(height: 18),
            FilledButton.icon(
              onPressed: _submitting ? null : _submit,
              icon: _submitting
                  ? const SizedBox(
                      width: 18,
                      height: 18,
                      child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white),
                    )
                  : const Icon(LucideIcons.send, size: 18),
              label: Text(_submitting ? 'Creando...' : 'Crear despacho'),
            ),
          ],
        ),
      ),
    );
  }
}

class _PurposePill extends StatelessWidget {
  const _PurposePill({required this.purpose});

  final String purpose;

  @override
  Widget build(BuildContext context) {
    final visual = _purposeVisual(purpose);
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 4),
      decoration: BoxDecoration(
        color: visual.color.withValues(alpha: 0.12),
        borderRadius: BorderRadius.circular(999),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Icon(visual.icon, size: 12, color: visual.color),
          const SizedBox(width: 4),
          Text(
            visual.label,
            style: TextStyle(fontSize: 11, fontWeight: FontWeight.w700, color: visual.color),
          ),
        ],
      ),
    );
  }
}

({String label, Color color, IconData icon}) _purposeVisual(String purpose) {
  return switch (purpose.toLowerCase()) {
    'mantenimiento' => (label: 'Mantenimiento', color: SilkColors.orange, icon: LucideIcons.wrench),
    'compra' => (label: 'Compra', color: const Color(0xFF7C3AED), icon: LucideIcons.shoppingBag),
    'entrega' => (label: 'Entrega', color: SilkColors.success, icon: LucideIcons.packageCheck),
    _ => (label: 'Traslado', color: SilkColors.primary, icon: LucideIcons.truck),
  };
}

({String label, Color color, IconData icon}) _statusVisual(String status) {
  return switch (status) {
    'en_ruta' => (label: 'En ruta', color: SilkColors.primary, icon: LucideIcons.navigation),
    'en_sitio' => (label: 'En sitio', color: const Color(0xFF8B5CF6), icon: LucideIcons.mapPin),
    'entregado' => (label: 'Entregado', color: SilkColors.success, icon: LucideIcons.circleCheck),
    'retrasado' => (label: 'Retrasado', color: SilkColors.danger, icon: LucideIcons.triangleAlert),
    'cancelado' => (label: 'Cancelado', color: SilkColors.muted, icon: LucideIcons.circleX),
    'programado' || 'preparando' => (label: 'Preparando', color: SilkColors.warning, icon: LucideIcons.clock),
    _ => (label: status, color: SilkColors.primary, icon: LucideIcons.truck),
  };
}

String _vehicleLabel(String vehicle) {
  return switch (vehicle) {
    'moto' => 'Moto',
    'camioneta' => 'Camioneta',
    'camion_grua' => 'Camión grúa',
    'cama_baja' => 'Cama baja',
    _ => vehicle,
  };
}

String _relativePing(DateTime pingAt) {
  final diff = DateTime.now().difference(pingAt);
  if (diff.inSeconds < 60) {
    final secs = diff.inSeconds < 0 ? 0 : diff.inSeconds;
    return 'hace ${secs}s';
  }
  if (diff.inMinutes < 60) {
    return 'hace ${diff.inMinutes}m';
  }
  return formatDateTime(pingAt);
}
