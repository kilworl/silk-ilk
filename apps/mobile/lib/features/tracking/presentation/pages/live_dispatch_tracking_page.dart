import 'dart:async';
import 'dart:convert';
import 'dart:typed_data';

import 'package:flutter_animate/flutter_animate.dart';
import 'package:flutter_map/flutter_map.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:geolocator/geolocator.dart';
import 'package:go_router/go_router.dart';
import 'package:image_picker/image_picker.dart';
import 'package:latlong2/latlong.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

import '../../../../core/error/failure.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../core/utils/formatters.dart';
import '../../../../core/widgets/scaffold_icon.dart';
import '../../../../core/widgets/silk_card.dart';
import '../../../auth/presentation/controllers/auth_controller.dart';
import '../../../phase1/presentation/widgets/mobile_signature_pad.dart';
import '../../data/tracking_repository.dart';
import '../controllers/live_gps_broadcaster.dart';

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
  final Set<String> _markingDelivered = <String>{};
  final Set<String> _checkingIn = <String>{};
  _DeliverySuccessInfo? _lastDeliverySuccess;
  int _tab = 0;
  Set<String> _perms = const {};
  String? _myId;

  bool get _canCreate => _perms.contains('dispatch:create');

  /// Solo el conductor asignado (con permiso de conducir) hace check-in, GPS y entrega.
  bool _canDrive(LiveDispatch d) =>
      _perms.contains('dispatch:drive') && d.driverUserId != null && d.driverUserId == _myId;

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
    // El GPS obligatorio vive en liveGpsBroadcasterProvider y NO se detiene al salir de esta pantalla.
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
      // GPS obligatorio automático: si ya hay un despacho mío con check-in activo, garantizar transmisión.
      final activeMine = items
          .where((d) => !d.isCompleted && d.isCheckedIn && _canDrive(d))
          .firstOrNull;
      if (activeMine != null) {
        final gps = ref.read(liveGpsBroadcasterProvider);
        if (gps.dispatchId != activeMine.id || !gps.isActive) {
          unawaited(ref.read(liveGpsBroadcasterProvider.notifier).startMandatory(activeMine));
        }
      }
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

  Future<void> _ensureMandatoryGps(LiveDispatch dispatch) async {
    if (dispatch.trackingToken.isEmpty) {
      _showSnack('Este despacho aún no tiene enlace de seguimiento activo.', isError: true);
      return;
    }
    final started = await ref.read(liveGpsBroadcasterProvider.notifier).startMandatory(dispatch);
    if (!mounted) return;
    if (started) {
      _showSnack('GPS obligatorio activo en segundo plano hasta confirmar la entrega.');
    } else {
      final err = ref.read(liveGpsBroadcasterProvider).lastError;
      _showSnack(
        err ?? 'Activa el permiso de ubicación en Ajustes para iniciar la ruta.',
        isError: true,
        actionLabel: 'Ajustes',
        onAction: () => unawaited(Geolocator.openAppSettings()),
      );
    }
  }

  Future<void> _confirmArrivalAndDelivery(LiveDispatch dispatch) async {
    if (_markingDelivered.contains(dispatch.id)) return;
    if (dispatch.trackingToken.isEmpty) {
      _showSnack('Este despacho aún no tiene enlace de seguimiento activo.', isError: true);
      return;
    }

    final user = ref.read(authControllerProvider).value?.user;
    final defaultReceiver = (user?.name.trim().isNotEmpty ?? false)
        ? user!.name.trim()
        : dispatch.driverName.trim();

    final confirmation = await showModalBottomSheet<_ArrivalConfirmationResult>(
      context: context,
      isScrollControlled: true,
      useSafeArea: true,
      showDragHandle: true,
      backgroundColor: Colors.white,
      shape: const RoundedRectangleBorder(borderRadius: BorderRadius.vertical(top: Radius.circular(24))),
      builder: (_) => _ConfirmArrivalSheet(dispatch: dispatch, defaultReceiverName: defaultReceiver),
    );

    if (confirmation == null || !mounted) return;

    setState(() => _markingDelivered.add(dispatch.id));
    try {
      Position? position;
      try {
        final serviceEnabled = await Geolocator.isLocationServiceEnabled();
        final permission = await Geolocator.checkPermission();
        if (serviceEnabled &&
            (permission == LocationPermission.always || permission == LocationPermission.whileInUse)) {
          position = await Geolocator.getCurrentPosition(
            locationSettings: const LocationSettings(
              accuracy: LocationAccuracy.high,
              timeLimit: Duration(seconds: 8),
            ),
          );
        }
      } catch (_) {
        position = null;
      }

      final repo = ref.read(trackingRepositoryProvider);
      await repo.completeDelivery(
        dispatch.trackingToken,
        lat: position?.latitude ?? dispatch.lastLat,
        lng: position?.longitude ?? dispatch.lastLng,
        accuracy: position?.accuracy,
        receiverName: confirmation.receiverName,
        deliveryNotes: confirmation.observations,
        signatureDataUrl: confirmation.signatureDataUrl,
        deliveryMediaUrl: confirmation.photoDataUrl,
      );
      await ref.read(liveGpsBroadcasterProvider.notifier).stopForCompletedDispatch(dispatch.id);

      if (!mounted) return;
      setState(() {
        _lastDeliverySuccess = _DeliverySuccessInfo(
          code: dispatch.code,
          projectName: dispatch.projectName.isNotEmpty ? dispatch.projectName : 'Destino confirmado',
          receiverName: confirmation.receiverName,
        );
      });
      _showSnack('Llegada confirmada y entrega cerrada con firma y foto.');
      await _loadDispatches();
    } catch (e) {
      if (!mounted) return;
      _showSnack(
        humanizeError(e, fallback: 'No pudimos confirmar la entrega. Revisa tu conexión e intenta de nuevo.'),
        isError: true,
      );
    } finally {
      if (mounted) {
        setState(() => _markingDelivered.remove(dispatch.id));
      }
    }
  }

  Future<void> _checkIn(LiveDispatch dispatch) async {
    if (_checkingIn.contains(dispatch.id)) return;
    if (dispatch.trackingToken.isEmpty) {
      _showSnack('Este despacho aún no tiene enlace de seguimiento activo.', isError: true);
      return;
    }
    final choice = await showModalBottomSheet<_CheckinChoice>(
      context: context,
      isScrollControlled: true,
      useSafeArea: true,
      showDragHandle: true,
      backgroundColor: Colors.white,
      shape: const RoundedRectangleBorder(borderRadius: BorderRadius.vertical(top: Radius.circular(24))),
      builder: (_) => _CheckinSheet(initialCargo: dispatch.cargoType, initialPickup: dispatch.pickupLocation),
    );
    if (choice == null || !mounted) return;

    setState(() => _checkingIn.add(dispatch.id));
    try {
      Position? position;
      if (await _ensureLocationPermission()) {
        try {
          position = await Geolocator.getCurrentPosition(
            locationSettings: const LocationSettings(
              accuracy: LocationAccuracy.high,
              timeLimit: Duration(seconds: 12),
            ),
          );
        } catch (_) {
          position = null;
        }
      }
      final repo = ref.read(trackingRepositoryProvider);
      final updated = await repo.checkInDispatch(
        dispatch.trackingToken,
        lat: position?.latitude,
        lng: position?.longitude,
        pickupLocation: choice.pickupLocation,
        cargoType: choice.cargoType,
        driverName: dispatch.driverName,
      );
      if (!mounted) return;
      final checkedInDispatch =
          updated ??
          dispatch.copyWith(
            checkedInAt: DateTime.now(),
            cargoType: choice.cargoType,
            pickupLocation: choice.pickupLocation,
            lastLat: position?.latitude,
            lastLng: position?.longitude,
          );
      setState(() {
        _dispatches = _dispatches.map((item) => item.id == dispatch.id ? checkedInDispatch : item).toList();
      });
      // GPS obligatorio automático inmediatamente después del check-in de carga.
      final started = await ref.read(liveGpsBroadcasterProvider.notifier).startMandatory(checkedInDispatch);
      if (!mounted) return;
      _showSnack(
        started
            ? 'Check-in registrado. GPS obligatorio activo en segundo plano hasta la entrega.'
            : 'Check-in registrado. Activa el permiso de GPS para iniciar la transmisión obligatoria.',
        isError: !started,
      );
    } catch (e) {
      if (!mounted) return;
      _showSnack(
        humanizeError(e, fallback: 'No pudimos registrar el check-in. Revisa tu señal e intenta de nuevo.'),
        isError: true,
      );
    } finally {
      if (mounted) setState(() => _checkingIn.remove(dispatch.id));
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
    final session = ref.watch(authControllerProvider).value;
    _myId = session?.user.id;
    _perms = ref.watch(myPermissionsProvider).value ?? {...?session?.user.permissions};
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
      floatingActionButton: _canCreate
          ? FloatingActionButton.extended(
              key: const Key('new-dispatch-fab'),
              onPressed: _openCreateDispatchSheet,
              backgroundColor: SilkColors.primary,
              foregroundColor: Colors.white,
              icon: const Icon(LucideIcons.plus),
              label: const Text('Nuevo despacho'),
            )
          : null,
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
        if (_lastDeliverySuccess != null) ...[
          _DeliverySuccessBanner(
            info: _lastDeliverySuccess!,
            onScanQr: () => unawaited(context.push('/scan')),
            onDismiss: () => setState(() => _lastDeliverySuccess = null),
          ),
          const SizedBox(height: 12),
        ],
        if (_dispatches.any(_canDrive)) ...[
          _DriverGpsGuideCard(
            isBroadcasting: ref.watch(liveGpsBroadcasterProvider).isActive,
            activeCode: ref.watch(liveGpsBroadcasterProvider).dispatchCode,
          ),
          const SizedBox(height: 12),
        ],
        if (ref.watch(liveGpsBroadcasterProvider).isActive) ...[
          _LiveTransmissionBanner(
            code: ref.watch(liveGpsBroadcasterProvider).dispatchCode ?? 'Despacho',
            sentPings: ref.watch(liveGpsBroadcasterProvider).sentPings,
            accuracyMeters: ref.watch(liveGpsBroadcasterProvider).lastAccuracy,
            speedKmh: ref.watch(liveGpsBroadcasterProvider).lastSpeedKmh,
          ),
          const SizedBox(height: 14),
        ],
        SizedBox(
          width: double.infinity,
          child: SegmentedButton<int>(
            key: const Key('dispatch-tabs'),
            showSelectedIcon: false,
            style: SegmentedButton.styleFrom(minimumSize: const Size(0, 44)),
            segments: [
              ButtonSegment(value: 0, label: Text('En ruta ahora (${active.length})')),
              ButtonSegment(value: 1, label: Text('Rutas guardadas (${completed.length})')),
            ],
            selected: {_tab},
            onSelectionChanged: (value) => setState(() => _tab = value.first),
          ),
        ),
        const SizedBox(height: 14),
        if (_tab == 1) ..._savedRoutes(completed) else ..._activeRoutes(active),
      ],
    );
  }

  List<Widget> _savedRoutes(List<LiveDispatch> completed) {
    if (completed.isEmpty) {
      return const [
        SilkCard(
          child: Padding(
            padding: EdgeInsets.symmetric(vertical: 12),
            child: Text(
              'Aún no hay rutas guardadas. Cuando entregues un despacho, su recorrido aparecerá aquí.',
              textAlign: TextAlign.center,
              style: TextStyle(color: SilkColors.muted, fontSize: 13),
            ),
          ),
        ),
      ];
    }
    return [
      for (final dispatch in completed) ...[_SavedRouteCard(dispatch: dispatch), const SizedBox(height: 10)],
    ];
  }

  List<Widget> _activeRoutes(List<LiveDispatch> active) {
    return [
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
              Text(
                _canCreate
                    ? 'Crea un despacho a Mamonal para iniciar el rastreo GPS en vivo.'
                    : 'Aquí aparecerán los despachos que te asignen o que puedas seguir.',
                textAlign: TextAlign.center,
                style: const TextStyle(color: SilkColors.muted, fontSize: 13),
              ),
              if (_canCreate) ...[
                const SizedBox(height: 16),
                FilledButton.icon(
                  onPressed: _openCreateDispatchSheet,
                  icon: const Icon(LucideIcons.plus, size: 18),
                  label: const Text('Crear despacho'),
                ),
              ],
            ],
          ),
        )
      else
        for (final dispatch in active) ...[
          _DispatchCard(
            dispatch: dispatch,
            canDrive: _canDrive(dispatch),
            isStreaming: ref.watch(liveGpsBroadcasterProvider).dispatchId == dispatch.id,
            isMarkingDelivered: _markingDelivered.contains(dispatch.id),
            isCheckingIn: _checkingIn.contains(dispatch.id),
            onToggleGps: () => unawaited(_ensureMandatoryGps(dispatch)),
            onMarkDelivered: () => unawaited(_confirmArrivalAndDelivery(dispatch)),
            onCheckIn: () => unawaited(_checkIn(dispatch)),
          ),
          const SizedBox(height: 12),
        ],
    ];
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
            'Paso 1: Haz Check-in de carga · Paso 2: El GPS obligatorio se activa solo (incluso en 2.º plano) · Paso 3: Confirma llegada con foto y firma',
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
    this.accuracyMeters,
    this.speedKmh,
  });

  final String code;
  final int sentPings;
  final double? accuracyMeters;
  final double? speedKmh;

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
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
            decoration: BoxDecoration(
              color: SilkColors.success.withValues(alpha: 0.16),
              borderRadius: BorderRadius.circular(999),
            ),
            child: const Text(
              'Obligatorio · 2.º plano',
              style: TextStyle(fontSize: 11.5, fontWeight: FontWeight.w700, color: Color(0xFF14532D)),
            ),
          ),
        ],
      ),
    );
  }
}

class _DispatchCard extends StatelessWidget {
  const _DispatchCard({
    required this.dispatch,
    required this.canDrive,
    required this.isStreaming,
    required this.isMarkingDelivered,
    required this.isCheckingIn,
    required this.onToggleGps,
    required this.onMarkDelivered,
    required this.onCheckIn,
  });

  final LiveDispatch dispatch;

  /// true = conductor asignado (acciones); false = solo seguimiento.
  final bool canDrive;
  final bool isStreaming;
  final bool isMarkingDelivered;
  final bool isCheckingIn;
  final VoidCallback? onToggleGps;
  final VoidCallback? onMarkDelivered;
  final VoidCallback? onCheckIn;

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
              if (dispatch.isScaffoldCargo) const ScaffoldBadge(),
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
                  dispatch.isScaffoldCargo
                      ? const ScaffoldIcon(size: 18)
                      : const Icon(LucideIcons.package, size: 15, color: SilkColors.muted),
                  const SizedBox(width: 8),
                  Expanded(child: Text(dispatch.itemsSummary, style: const TextStyle(fontSize: 13))),
                ],
              ),
            ),
          ],
          const SizedBox(height: 12),
          _StepBar(step: _dispatchStep(dispatch)),
          if (dispatch.breadcrumbs.isNotEmpty || dispatch.hasCoordinates) ...[
            const SizedBox(height: 12),
            _RouteMap(dispatch: dispatch, height: canDrive ? 170 : 220),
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
            if (!canDrive) ...[
              const SizedBox(height: 12),
              const _MonitorNote(),
            ] else ...[
              if (!dispatch.isCheckedIn) ...[
                const SizedBox(height: 14),
                FilledButton.icon(
                  key: Key('checkin-${dispatch.id}'),
                  onPressed: isCheckingIn ? null : onCheckIn,
                  style: FilledButton.styleFrom(
                    backgroundColor: SilkColors.orange,
                    minimumSize: const Size.fromHeight(52),
                  ),
                  icon: isCheckingIn
                      ? const SizedBox(
                          width: 18,
                          height: 18,
                          child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white),
                        )
                      : const Icon(LucideIcons.packageCheck, size: 20),
                  label: Text(
                    isCheckingIn ? 'Registrando check-in...' : 'Check-in de carga (activa GPS)',
                    style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w700),
                  ),
                ),
              ] else if (isStreaming) ...[
                const SizedBox(height: 12),
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
                  decoration: BoxDecoration(
                    color: SilkColors.success.withValues(alpha: 0.10),
                    borderRadius: BorderRadius.circular(12),
                    border: Border.all(color: SilkColors.success.withValues(alpha: 0.35)),
                  ),
                  child: const Row(
                    children: [
                      Icon(LucideIcons.radio, size: 18, color: SilkColors.success),
                      SizedBox(width: 8),
                      Expanded(
                        child: Text(
                          'GPS obligatorio activo en segundo plano hasta confirmar la entrega.',
                          style: TextStyle(
                            fontSize: 12.5,
                            fontWeight: FontWeight.w700,
                            color: Color(0xFF14532D),
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
              ] else ...[
                const SizedBox(height: 12),
                FilledButton.icon(
                  onPressed: onToggleGps,
                  style: FilledButton.styleFrom(
                    backgroundColor: SilkColors.primary,
                    minimumSize: const Size.fromHeight(48),
                  ),
                  icon: const Icon(LucideIcons.navigation, size: 18),
                  label: const Text(
                    'Activar permiso GPS obligatorio',
                    style: TextStyle(fontSize: 15, fontWeight: FontWeight.w700),
                  ),
                ),
              ],
            ],
            const SizedBox(height: 12),
            _ArrivalConfirmationBanner(
              dispatch: dispatch,
              isSubmitting: isMarkingDelivered,
              onConfirmArrival: onMarkDelivered,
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
  String _cargoType = 'andamio';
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
        cargoType: _cargoType,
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
            const Text('Tipo de carga', style: TextStyle(fontSize: 13, fontWeight: FontWeight.w700)),
            const SizedBox(height: 8),
            _CargoChoice(value: _cargoType, onChanged: (v) => setState(() => _cargoType = v)),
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
  return switch (status.toLowerCase()) {
    'en_ruta' => (label: 'En ruta', color: SilkColors.primary, icon: LucideIcons.navigation),
    'en_sitio' => (label: 'En sitio', color: const Color(0xFF8B5CF6), icon: LucideIcons.mapPin),
    'entregado' || 'delivered' || 'completado' => (
      label: 'Entregado',
      color: SilkColors.success,
      icon: LucideIcons.circleCheck,
    ),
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

int _dispatchStep(LiveDispatch d) {
  final s = d.status.toLowerCase();
  if (s == 'entregado' || s == 'delivered' || s == 'completado') return 3;
  if (s == 'en_sitio' || s == 'llegando') return 2;
  if (d.isCheckedIn) return 1;
  return 0;
}

const _cargoOptions = <({String value, String label})>[
  (value: 'andamio', label: 'Andamio'),
  (value: 'herramienta', label: 'Herramientas'),
  (value: 'equipo', label: 'Equipos'),
  (value: 'material', label: 'Material'),
];

class _CargoChoice extends StatelessWidget {
  const _CargoChoice({required this.value, required this.onChanged});

  final String value;
  final ValueChanged<String> onChanged;

  @override
  Widget build(BuildContext context) {
    return Wrap(
      spacing: 8,
      runSpacing: 8,
      children: [
        for (final option in _cargoOptions)
          ChoiceChip(
            avatar: option.value == 'andamio' ? const ScaffoldIcon(size: 18) : null,
            label: Text(option.label),
            padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 10),
            selected: value == option.value,
            onSelected: (_) => onChanged(option.value),
          ),
      ],
    );
  }
}

class _CheckinChoice {
  const _CheckinChoice(this.cargoType, this.pickupLocation);

  final String cargoType;
  final String pickupLocation;
}

class _CheckinSheet extends StatefulWidget {
  const _CheckinSheet({required this.initialCargo, required this.initialPickup});

  final String initialCargo;
  final String initialPickup;

  @override
  State<_CheckinSheet> createState() => _CheckinSheetState();
}

class _CheckinSheetState extends State<_CheckinSheet> {
  late String _cargo = widget.initialCargo == 'material' ? 'andamio' : widget.initialCargo;
  late final TextEditingController _pickup = TextEditingController(text: widget.initialPickup);

  @override
  void dispose() {
    _pickup.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final bottomInset = MediaQuery.of(context).viewInsets.bottom;
    return SingleChildScrollView(
      padding: EdgeInsets.fromLTRB(20, 4, 20, 24 + bottomInset),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          const Text('Check-in de carga', style: TextStyle(fontSize: 18, fontWeight: FontWeight.w700)),
          const SizedBox(height: 4),
          const Text(
            'Marcamos tu ubicación actual como punto de salida.',
            style: TextStyle(color: SilkColors.muted, fontSize: 13),
          ),
          const SizedBox(height: 16),
          const Text('¿Qué vas a llevar?', style: TextStyle(fontSize: 13, fontWeight: FontWeight.w700)),
          const SizedBox(height: 8),
          _CargoChoice(value: _cargo, onChanged: (v) => setState(() => _cargo = v)),
          const SizedBox(height: 14),
          TextField(
            controller: _pickup,
            textInputAction: TextInputAction.done,
            decoration: const InputDecoration(
              labelText: 'Lugar de recogida (opcional)',
              hintText: 'Ej. Bodega principal',
              prefixIcon: Icon(LucideIcons.mapPin, size: 18),
            ),
          ),
          const SizedBox(height: 18),
          FilledButton.icon(
            onPressed: () => Navigator.of(context).pop(_CheckinChoice(_cargo, _pickup.text.trim())),
            style: FilledButton.styleFrom(
              backgroundColor: SilkColors.orange,
              minimumSize: const Size.fromHeight(52),
            ),
            icon: const Icon(LucideIcons.packageCheck, size: 20),
            label: const Text('Confirmar check-in', style: TextStyle(fontSize: 16)),
          ),
        ],
      ),
    );
  }
}

class _StepBar extends StatelessWidget {
  const _StepBar({required this.step});

  final int step;

  static const _labels = ['Check-in carga', 'En ruta', 'Llegando', 'Entregado'];
  static const _off = Color(0xFFE2E8F0);

  @override
  Widget build(BuildContext context) {
    return Row(
      key: const Key('dispatch-step-bar'),
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        for (var i = 0; i < _labels.length; i++)
          Expanded(
            child: Column(
              children: [
                Row(
                  children: [
                    Expanded(
                      child: _line(i == 0 ? Colors.transparent : (i <= step ? SilkColors.primary : _off)),
                    ),
                    Container(
                      width: i == step ? 22 : 16,
                      height: i == step ? 22 : 16,
                      decoration: BoxDecoration(
                        color: i <= step ? SilkColors.primary : _off,
                        shape: BoxShape.circle,
                        border: i == step
                            ? Border.all(color: SilkColors.primary.withValues(alpha: 0.3), width: 4)
                            : null,
                      ),
                      child: i < step ? const Icon(Icons.check, size: 11, color: Colors.white) : null,
                    ),
                    Expanded(
                      child: _line(
                        i == _labels.length - 1 ? Colors.transparent : (i < step ? SilkColors.primary : _off),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 4),
                Text(
                  _labels[i],
                  textAlign: TextAlign.center,
                  maxLines: 2,
                  style: TextStyle(
                    fontSize: 10.5,
                    fontWeight: i == step ? FontWeight.w800 : FontWeight.w500,
                    color: i == step ? SilkColors.ink : SilkColors.muted,
                  ),
                ),
              ],
            ),
          ),
      ],
    );
  }

  Widget _line(Color color) => Container(height: 3, color: color);
}

/// Aviso para quien solo sigue el despacho (admin, bodega o con permiso de monitoreo).
class _MonitorNote extends StatelessWidget {
  const _MonitorNote();

  @override
  Widget build(BuildContext context) {
    return Container(
      key: const Key('monitor-note'),
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
      decoration: BoxDecoration(
        color: SilkColors.primary.withValues(alpha: 0.06),
        borderRadius: BorderRadius.circular(10),
      ),
      child: const Row(
        children: [
          Icon(LucideIcons.eye, size: 16, color: SilkColors.primary),
          SizedBox(width: 8),
          Expanded(
            child: Text(
              'Modo seguimiento: el check-in, el GPS y la entrega los registra el conductor asignado.',
              style: TextStyle(fontSize: 12.5, color: SilkColors.ink),
            ),
          ),
        ],
      ),
    );
  }
}

/// Mapa con calles (OpenStreetMap), la ruta recorrida, la salida y la posición actual.
class _RouteMap extends StatelessWidget {
  const _RouteMap({required this.dispatch, this.height = 200});

  final LiveDispatch dispatch;
  final double height;

  @override
  Widget build(BuildContext context) {
    final route = [for (final p in dispatch.breadcrumbs) LatLng(p.lat, p.lng)];
    final current = dispatch.hasCoordinates
        ? LatLng(dispatch.lastLat!, dispatch.lastLng!)
        : (route.isNotEmpty ? route.last : null);
    final start = dispatch.pickupLat != null && dispatch.pickupLng != null
        ? LatLng(dispatch.pickupLat!, dispatch.pickupLng!)
        : (route.isNotEmpty ? route.first : null);
    final points = [...route, ?current, ?start];
    final fit = points.length >= 2
        ? CameraFit.coordinates(
            coordinates: points,
            padding: const EdgeInsets.fromLTRB(36, 36, 36, 44),
            maxZoom: 16,
          )
        : null;

    return Container(
      key: const Key('route-map'),
      height: height,
      decoration: BoxDecoration(borderRadius: BorderRadius.circular(12)),
      clipBehavior: Clip.antiAlias,
      child: FlutterMap(
        options: MapOptions(
          initialCenter: current ?? const LatLng(10.3545, -75.5092),
          initialZoom: 15,
          initialCameraFit: fit,
          // Sin arrastre con un dedo: dentro de la lista ese gesto debe desplazar la pantalla.
          interactionOptions: const InteractionOptions(
            flags: InteractiveFlag.pinchZoom | InteractiveFlag.doubleTapZoom,
          ),
        ),
        children: [
          TileLayer(
            urlTemplate: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
            userAgentPackageName: 'co.ilk.silk_mobile',
          ),
          if (route.length >= 2)
            PolylineLayer(
              polylines: [Polyline(points: route, strokeWidth: 4.5, color: SilkColors.primary)],
            ),
          MarkerLayer(
            markers: [
              if (start != null)
                Marker(
                  point: start,
                  width: 18,
                  height: 18,
                  child: const _MapDot(color: SilkColors.orange),
                ),
              if (current != null)
                Marker(
                  point: current,
                  width: 34,
                  height: 34,
                  child: Container(
                    decoration: BoxDecoration(
                      color: dispatch.isCompleted ? SilkColors.success : SilkColors.primary,
                      shape: BoxShape.circle,
                      border: Border.all(color: Colors.white, width: 2.5),
                      boxShadow: const [BoxShadow(color: Color(0x33000000), blurRadius: 6)],
                    ),
                    child: const Icon(LucideIcons.truck, size: 17, color: Colors.white),
                  ),
                ),
            ],
          ),
          SimpleAttributionLayer(
            builder: (_) => const Text('OpenStreetMap', style: TextStyle(fontSize: 11)),
          ),
        ],
      ),
    );
  }
}

class _MapDot extends StatelessWidget {
  const _MapDot({required this.color});

  final Color color;

  @override
  Widget build(BuildContext context) => Container(
    decoration: BoxDecoration(
      color: color,
      shape: BoxShape.circle,
      border: Border.all(color: Colors.white, width: 2.5),
    ),
  );
}

class _SavedRouteCard extends StatelessWidget {
  const _SavedRouteCard({required this.dispatch});

  final LiveDispatch dispatch;

  @override
  Widget build(BuildContext context) {
    final minutes =
        dispatch.durationMinutes ??
        (dispatch.deliveredAt?.difference(dispatch.checkedInAt ?? dispatch.createdAt).inMinutes);
    final km = dispatch.distanceKm;
    final visual = _statusVisual(dispatch.status);
    return SilkCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            children: [
              if (dispatch.isScaffoldCargo) ...[const ScaffoldIcon(size: 26), const SizedBox(width: 8)],
              Expanded(
                child: Text(
                  dispatch.projectName.isNotEmpty ? dispatch.projectName : 'Frente Mamonal',
                  style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w700),
                ),
              ),
              Text(
                visual.label,
                style: TextStyle(fontSize: 12, fontWeight: FontWeight.w700, color: visual.color),
              ),
            ],
          ),
          const SizedBox(height: 4),
          Text(
            [
              if (dispatch.code.isNotEmpty) dispatch.code,
              if (dispatch.driverName.isNotEmpty) dispatch.driverName,
              formatDateTime(dispatch.deliveredAt ?? dispatch.lastPingAt ?? dispatch.createdAt),
            ].join(' · '),
            style: const TextStyle(fontSize: 12, color: SilkColors.muted),
          ),
          const SizedBox(height: 10),
          Row(
            children: [
              Expanded(
                child: _MetricTile(
                  icon: LucideIcons.clock,
                  iconColor: SilkColors.primary,
                  label: 'Duración',
                  value: minutes != null && minutes >= 0 ? '$minutes min' : 'Sin dato',
                ),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: _MetricTile(
                  icon: LucideIcons.route,
                  iconColor: SilkColors.primary,
                  label: 'Distancia',
                  value: km != null ? '${km.toStringAsFixed(1)} km' : 'Sin dato',
                ),
              ),
            ],
          ),
          if (dispatch.breadcrumbs.length >= 2) ...[
            const SizedBox(height: 10),
            _RouteMap(dispatch: dispatch, height: 170),
          ],
          if (_hasDeliveryProof(dispatch)) ...[
            const SizedBox(height: 12),
            _DeliveryProofSection(dispatch: dispatch),
          ],
        ],
      ),
    );
  }
}

bool _hasDeliveryProof(LiveDispatch dispatch) =>
    (dispatch.lastNote?.trim().isNotEmpty ?? false) ||
    (dispatch.signatureDataUrl?.trim().isNotEmpty ?? false) ||
    (dispatch.deliveryMediaUrl?.trim().isNotEmpty ?? false);

Uint8List? _tryDecodeDataUrl(String source) {
  final trimmed = source.trim();
  if (!trimmed.startsWith('data:image/')) return null;
  final commaIndex = trimmed.indexOf(',');
  if (commaIndex == -1 || commaIndex >= trimmed.length - 1) return null;
  try {
    return base64Decode(trimmed.substring(commaIndex + 1));
  } catch (_) {
    return null;
  }
}

class _DeliveryProofSection extends StatelessWidget {
  const _DeliveryProofSection({required this.dispatch});

  final LiveDispatch dispatch;

  void _openPreview(BuildContext context, {required String title, required String source, bool isSignature = false}) {
    unawaited(
      showDialog<void>(
        context: context,
        builder: (dialogContext) => Dialog.fullscreen(
          backgroundColor: Colors.black.withValues(alpha: 0.92),
          child: SafeArea(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Padding(
                  padding: const EdgeInsets.fromLTRB(16, 10, 8, 10),
                  child: Row(
                    children: [
                      Expanded(
                        child: Text(
                          title,
                          style: const TextStyle(color: Colors.white, fontSize: 16, fontWeight: FontWeight.w700),
                        ),
                      ),
                      IconButton(
                        tooltip: 'Cerrar vista previa',
                        onPressed: () => Navigator.of(dialogContext).pop(),
                        icon: const Icon(LucideIcons.x, color: Colors.white),
                      ),
                    ],
                  ),
                ),
                Expanded(
                  child: InteractiveViewer(
                    minScale: 0.8,
                    maxScale: 4.0,
                    child: Center(
                      child: Padding(
                        padding: const EdgeInsets.all(16),
                        child: isSignature
                            ? Container(
                                padding: const EdgeInsets.all(16),
                                decoration: BoxDecoration(
                                  color: Colors.white,
                                  borderRadius: BorderRadius.circular(16),
                                ),
                                child: _ProofImage(source: source, fit: BoxFit.contain),
                              )
                            : ClipRRect(
                                borderRadius: BorderRadius.circular(14),
                                child: _ProofImage(source: source, fit: BoxFit.contain),
                              ),
                      ),
                    ),
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final note = dispatch.lastNote?.trim();
    final signature = dispatch.signatureDataUrl?.trim();
    final photo = dispatch.deliveryMediaUrl?.trim();
    final hasSignature = signature != null && signature.isNotEmpty;
    final hasPhoto = photo != null && photo.isNotEmpty;

    return Container(
      key: Key('delivery-proof-${dispatch.id}'),
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: SilkColors.background,
        borderRadius: BorderRadius.circular(14),
        border: Border.all(color: SilkColors.border),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          const Row(
            children: [
              Icon(LucideIcons.fileCheck, size: 15, color: SilkColors.success),
              SizedBox(width: 6),
              Text(
                'Comprobante de entrega',
                style: TextStyle(fontSize: 12.5, fontWeight: FontWeight.w800, color: SilkColors.ink),
              ),
            ],
          ),
          if (note != null && note.isNotEmpty) ...[
            const SizedBox(height: 6),
            Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Padding(
                  padding: EdgeInsets.only(top: 2),
                  child: Icon(LucideIcons.userCheck, size: 13, color: SilkColors.muted),
                ),
                const SizedBox(width: 6),
                Expanded(
                  child: Text(
                    note,
                    style: const TextStyle(fontSize: 12.5, color: SilkColors.ink, height: 1.3),
                  ),
                ),
              ],
            ),
          ],
          if (hasSignature || hasPhoto) ...[
            const SizedBox(height: 10),
            Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                if (hasSignature)
                  Expanded(
                    child: _ProofThumbCard(
                      label: 'Firma electrónica',
                      source: signature,
                      isSignature: true,
                      onTap: () => _openPreview(
                        context,
                        title: 'Firma electrónica',
                        source: signature,
                        isSignature: true,
                      ),
                    ),
                  ),
                if (hasSignature && hasPhoto) const SizedBox(width: 10),
                if (hasPhoto)
                  Expanded(
                    child: _ProofThumbCard(
                      label: 'Evidencia fotográfica',
                      source: photo,
                      onTap: () => _openPreview(
                        context,
                        title: 'Evidencia fotográfica',
                        source: photo,
                      ),
                    ),
                  ),
              ],
            ),
          ],
        ],
      ),
    );
  }
}

class _ProofThumbCard extends StatelessWidget {
  const _ProofThumbCard({
    required this.label,
    required this.source,
    required this.onTap,
    this.isSignature = false,
  });

  final String label;
  final String source;
  final VoidCallback onTap;
  final bool isSignature;

  @override
  Widget build(BuildContext context) {
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(12),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Text(
            label,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: const TextStyle(fontSize: 11, fontWeight: FontWeight.w700, color: SilkColors.muted),
          ),
          const SizedBox(height: 5),
          Container(
            height: 92,
            decoration: BoxDecoration(
              color: isSignature ? Colors.white : SilkColors.surface,
              borderRadius: BorderRadius.circular(12),
              border: Border.all(color: SilkColors.border),
            ),
            clipBehavior: Clip.antiAlias,
            child: Stack(
              fit: StackFit.expand,
              children: [
                Padding(
                  padding: isSignature ? const EdgeInsets.all(6) : EdgeInsets.zero,
                  child: _ProofImage(source: source, fit: isSignature ? BoxFit.contain : BoxFit.cover),
                ),
                Positioned(
                  right: 6,
                  bottom: 6,
                  child: Container(
                    padding: const EdgeInsets.all(4),
                    decoration: BoxDecoration(
                      color: Colors.black.withValues(alpha: 0.55),
                      borderRadius: BorderRadius.circular(999),
                    ),
                    child: const Icon(LucideIcons.zoomIn, size: 12, color: Colors.white),
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class _ProofImage extends StatelessWidget {
  const _ProofImage({required this.source, required this.fit});

  final String source;
  final BoxFit fit;

  @override
  Widget build(BuildContext context) {
    final decoded = _tryDecodeDataUrl(source);
    if (decoded != null) {
      return Image.memory(
        decoded,
        fit: fit,
        errorBuilder: (_, _, _) => const _ProofImageFallback(),
      );
    }
    return Image.network(
      source,
      fit: fit,
      errorBuilder: (_, _, _) => const _ProofImageFallback(),
    );
  }
}

class _ProofImageFallback extends StatelessWidget {
  const _ProofImageFallback();

  @override
  Widget build(BuildContext context) {
    return const Center(
      child: Icon(LucideIcons.imageOff, size: 22, color: SilkColors.muted),
    );
  }
}

class _DeliverySuccessInfo {
  const _DeliverySuccessInfo({
    required this.code,
    required this.projectName,
    required this.receiverName,
  });

  final String code;
  final String projectName;
  final String receiverName;
}

class _DeliverySuccessBanner extends StatelessWidget {
  const _DeliverySuccessBanner({
    required this.info,
    required this.onScanQr,
    required this.onDismiss,
  });

  final _DeliverySuccessInfo info;
  final VoidCallback onScanQr;
  final VoidCallback onDismiss;

  @override
  Widget build(BuildContext context) {
    final subtitle = [
      if (info.code.isNotEmpty) info.code,
      info.projectName,
      if (info.receiverName.isNotEmpty) 'Recibe: ${info.receiverName}',
    ].join(' · ');

    return Container(
      key: const Key('delivery-success-banner'),
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: SilkColors.success.withValues(alpha: 0.12),
        borderRadius: BorderRadius.circular(18),
        border: Border.all(color: SilkColors.success.withValues(alpha: 0.45)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Container(
                padding: const EdgeInsets.all(8),
                decoration: const BoxDecoration(color: SilkColors.success, shape: BoxShape.circle),
                child: const Icon(LucideIcons.circleCheck, color: Colors.white, size: 18),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    const Text(
                      '¡Llegada confirmada y ruta cerrada!',
                      style: TextStyle(fontSize: 14.5, fontWeight: FontWeight.w800, color: Color(0xFF14532D)),
                    ),
                    const SizedBox(height: 2),
                    Text(
                      '$subtitle · Firma y evidencia fotográfica guardadas.',
                      style: const TextStyle(fontSize: 12.5, color: Color(0xFF166534), height: 1.3),
                    ),
                  ],
                ),
              ),
              IconButton(
                tooltip: 'Cerrar aviso',
                onPressed: onDismiss,
                visualDensity: VisualDensity.compact,
                icon: const Icon(LucideIcons.x, size: 16, color: Color(0xFF166534)),
              ),
            ],
          ),
          const SizedBox(height: 10),
          FilledButton.icon(
            key: const Key('delivery-success-scan-btn'),
            onPressed: onScanQr,
            style: FilledButton.styleFrom(
              backgroundColor: SilkColors.success,
              minimumSize: const Size.fromHeight(44),
            ),
            icon: const Icon(LucideIcons.qrCode, size: 18),
            label: const Text(
              'Escanear QR / Revisar herramienta',
              style: TextStyle(fontWeight: FontWeight.w700),
            ),
          ),
        ],
      ),
    );
  }
}

class _ArrivalConfirmationBanner extends StatelessWidget {
  const _ArrivalConfirmationBanner({
    required this.dispatch,
    required this.isSubmitting,
    required this.onConfirmArrival,
  });

  final LiveDispatch dispatch;
  final bool isSubmitting;
  final VoidCallback? onConfirmArrival;

  @override
  Widget build(BuildContext context) {
    final destination = dispatch.projectName.isNotEmpty ? dispatch.projectName : 'tu destino';
    return Container(
      key: Key('arrival-banner-${dispatch.id}'),
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: SilkColors.success.withValues(alpha: 0.08),
        borderRadius: BorderRadius.circular(14),
        border: Border.all(color: SilkColors.success.withValues(alpha: 0.38)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            children: [
              const Icon(LucideIcons.mapPinCheck, size: 17, color: SilkColors.success),
              const SizedBox(width: 8),
              Expanded(
                child: Text(
                  '¿Llegaste a tu destino? ($destination)',
                  style: const TextStyle(
                    fontSize: 13.5,
                    fontWeight: FontWeight.w800,
                    color: Color(0xFF14532D),
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: 4),
          const Text(
            'Registra evidencia fotográfica y firma electrónica para cerrar la ruta.',
            style: TextStyle(fontSize: 12, color: Color(0xFF166534)),
          ),
          const SizedBox(height: 10),
          FilledButton.icon(
            key: Key('confirm-arrival-${dispatch.id}'),
            onPressed: isSubmitting ? null : onConfirmArrival,
            style: FilledButton.styleFrom(
              backgroundColor: SilkColors.success,
              minimumSize: const Size.fromHeight(48),
            ),
            icon: isSubmitting
                ? const SizedBox(
                    width: 18,
                    height: 18,
                    child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white),
                  )
                : const Icon(LucideIcons.circleCheck, size: 18),
            label: Text(
              isSubmitting
                  ? 'Confirmando entrega...'
                  : '¿Llegaste a tu destino? Confirmar entrega con firma y foto',
              textAlign: TextAlign.center,
              style: const TextStyle(fontSize: 13.5, fontWeight: FontWeight.w700),
            ),
          ),
        ],
      ),
    );
  }
}

class _ArrivalConfirmationResult {
  const _ArrivalConfirmationResult({
    required this.receiverName,
    required this.signatureDataUrl,
    required this.photoDataUrl,
    this.observations = '',
  });

  final String receiverName;
  final String signatureDataUrl;
  final String photoDataUrl;
  final String observations;
}

class _ConfirmArrivalSheet extends StatefulWidget {
  const _ConfirmArrivalSheet({
    required this.dispatch,
    required this.defaultReceiverName,
  });

  final LiveDispatch dispatch;
  final String defaultReceiverName;

  @override
  State<_ConfirmArrivalSheet> createState() => _ConfirmArrivalSheetState();
}

class _ConfirmArrivalSheetState extends State<_ConfirmArrivalSheet> {
  static const int _maxPhotoBytes = 1400000;

  final ImagePicker _imagePicker = ImagePicker();
  final MobileSignatureController _signatureController = MobileSignatureController();
  late final TextEditingController _receiverController;
  final TextEditingController _observationsController = TextEditingController();

  bool _arrivalConfirmed = true;
  Uint8List? _photoBytes;
  String? _photoDataUrl;
  bool _pickingPhoto = false;
  bool _exporting = false;
  String? _validationError;

  @override
  void initState() {
    super.initState();
    _receiverController = TextEditingController(text: widget.defaultReceiverName);
  }

  @override
  void dispose() {
    _signatureController.dispose();
    _receiverController.dispose();
    _observationsController.dispose();
    super.dispose();
  }

  Future<void> _pickPhoto(ImageSource source) async {
    if (_pickingPhoto) return;
    setState(() {
      _pickingPhoto = true;
      _validationError = null;
    });
    try {
      final picked = await _imagePicker.pickImage(
        source: source,
        maxWidth: 1280,
        maxHeight: 1280,
        imageQuality: 72,
      );
      if (picked == null || !mounted) return;
      final bytes = await picked.readAsBytes();
      if (!mounted) return;
      if (bytes.length > _maxPhotoBytes) {
        setState(() {
          _validationError = 'La foto seleccionada es muy pesada. Intenta tomar otra o elegir una más liviana.';
        });
        return;
      }
      final mime = picked.name.toLowerCase().endsWith('.png') ? 'image/png' : 'image/jpeg';
      setState(() {
        _photoBytes = bytes;
        _photoDataUrl = 'data:$mime;base64,${base64Encode(bytes)}';
        _validationError = null;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _validationError = humanizeError(
          e,
          fallback: 'No pudimos acceder a la cámara o galería. Verifica los permisos e intenta de nuevo.',
        );
      });
    } finally {
      if (mounted) {
        setState(() => _pickingPhoto = false);
      }
    }
  }

  Future<void> _submit() async {
    if (_exporting) return;

    if (!_arrivalConfirmed) {
      setState(() => _validationError = 'Marca la confirmación de llegada al destino para continuar.');
      return;
    }

    final receiver = _receiverController.text.trim();
    if (receiver.isEmpty) {
      setState(() => _validationError = 'Ingresa el nombre de quien recibe la entrega.');
      return;
    }

    if (_photoBytes == null || _photoDataUrl == null) {
      setState(() => _validationError = 'Adjunta una evidencia fotográfica de llegada (cámara o galería).');
      return;
    }

    if (!_signatureController.hasSignature) {
      setState(() => _validationError = 'La firma electrónica de recepción es obligatoria para cerrar la ruta.');
      return;
    }

    setState(() {
      _exporting = true;
      _validationError = null;
    });

    try {
      final signatureDataUrl = await _signatureController.toPngDataUrl();
      if (!mounted) return;
      if (signatureDataUrl == null || signatureDataUrl.isEmpty) {
        setState(() {
          _exporting = false;
          _validationError = 'No pudimos procesar la firma. Intenta firmar nuevamente.';
        });
        return;
      }

      Navigator.of(context).pop(
        _ArrivalConfirmationResult(
          receiverName: receiver,
          signatureDataUrl: signatureDataUrl,
          photoDataUrl: _photoDataUrl!,
          observations: _observationsController.text.trim(),
        ),
      );
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _exporting = false;
        _validationError = humanizeError(e, fallback: 'No pudimos preparar la confirmación. Intenta de nuevo.');
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final bottomInset = MediaQuery.of(context).viewInsets.bottom;
    final destination = widget.dispatch.projectName.isNotEmpty ? widget.dispatch.projectName : 'tu destino';
    final hasPhoto = _photoBytes != null;

    return SingleChildScrollView(
      padding: EdgeInsets.fromLTRB(20, 4, 20, 24 + bottomInset),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            children: [
              Container(
                padding: const EdgeInsets.all(9),
                decoration: BoxDecoration(
                  color: SilkColors.success.withValues(alpha: 0.14),
                  borderRadius: BorderRadius.circular(12),
                ),
                child: const Icon(LucideIcons.mapPinCheck, size: 20, color: SilkColors.success),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    const Text(
                      'Confirmar llegada al destino',
                      style: TextStyle(fontSize: 18, fontWeight: FontWeight.w800),
                    ),
                    if (widget.dispatch.code.isNotEmpty)
                      Text(
                        '${widget.dispatch.code} · $destination',
                        style: const TextStyle(fontSize: 12.5, color: SilkColors.muted),
                      ),
                  ],
                ),
              ),
            ],
          ),
          const SizedBox(height: 14),
          InkWell(
            onTap: () => setState(() => _arrivalConfirmed = !_arrivalConfirmed),
            borderRadius: BorderRadius.circular(14),
            child: Container(
              padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
              decoration: BoxDecoration(
                color: (_arrivalConfirmed ? SilkColors.success : SilkColors.muted).withValues(alpha: 0.08),
                borderRadius: BorderRadius.circular(14),
                border: Border.all(
                  color: (_arrivalConfirmed ? SilkColors.success : SilkColors.border).withValues(alpha: 0.55),
                ),
              ),
              child: Row(
                children: [
                  Checkbox(
                    value: _arrivalConfirmed,
                    activeColor: SilkColors.success,
                    onChanged: (value) => setState(() => _arrivalConfirmed = value ?? false),
                  ),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          'Confirmo que llegué a $destination',
                          style: const TextStyle(fontSize: 13.5, fontWeight: FontWeight.w700, color: SilkColors.ink),
                        ),
                        const SizedBox(height: 2),
                        const Text(
                          'Se guardará la ubicación GPS actual, evidencia fotográfica y firma de recepción.',
                          style: TextStyle(fontSize: 12, color: SilkColors.muted),
                        ),
                      ],
                    ),
                  ),
                ],
              ),
            ),
          ),
          const SizedBox(height: 14),
          TextField(
            key: const Key('arrival-receiver-input'),
            controller: _receiverController,
            textInputAction: TextInputAction.next,
            decoration: const InputDecoration(
              labelText: 'Quien recibe',
              hintText: 'Nombre completo de quien recibe en obra o bodega',
              prefixIcon: Icon(LucideIcons.userCheck, size: 18),
            ),
          ),
          const SizedBox(height: 16),
          Row(
            children: [
              const Icon(LucideIcons.camera, size: 16, color: SilkColors.primary),
              const SizedBox(width: 6),
              const Expanded(
                child: Text(
                  'Evidencia fotográfica de llegada',
                  style: TextStyle(fontSize: 14, fontWeight: FontWeight.w700, color: SilkColors.ink),
                ),
              ),
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                decoration: BoxDecoration(
                  color: (hasPhoto ? SilkColors.success : SilkColors.warning).withValues(alpha: 0.14),
                  borderRadius: BorderRadius.circular(999),
                ),
                child: Text(
                  hasPhoto ? 'Foto lista' : 'Requerida',
                  style: TextStyle(
                    fontSize: 11,
                    fontWeight: FontWeight.w700,
                    color: hasPhoto ? SilkColors.success : SilkColors.warning,
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: 8),
          Row(
            children: [
              Expanded(
                child: OutlinedButton.icon(
                  key: const Key('arrival-camera-btn'),
                  onPressed: _pickingPhoto ? null : () => unawaited(_pickPhoto(ImageSource.camera)),
                  icon: const Icon(LucideIcons.camera, size: 17),
                  label: const Text('Tomar foto'),
                ),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: OutlinedButton.icon(
                  key: const Key('arrival-gallery-btn'),
                  onPressed: _pickingPhoto ? null : () => unawaited(_pickPhoto(ImageSource.gallery)),
                  icon: const Icon(LucideIcons.image, size: 17),
                  label: const Text('Galería'),
                ),
              ),
            ],
          ),
          if (hasPhoto) ...[
            const SizedBox(height: 10),
            Stack(
              children: [
                ClipRRect(
                  borderRadius: BorderRadius.circular(14),
                  child: Image.memory(
                    _photoBytes!,
                    height: 150,
                    width: double.infinity,
                    fit: BoxFit.cover,
                  ),
                ),
                Positioned(
                  top: 8,
                  left: 8,
                  child: Container(
                    padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                    decoration: BoxDecoration(
                      color: Colors.black.withValues(alpha: 0.65),
                      borderRadius: BorderRadius.circular(999),
                    ),
                    child: const Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Icon(LucideIcons.circleCheck, size: 12, color: Colors.white),
                        SizedBox(width: 4),
                        Text(
                          'Evidencia adjunta',
                          style: TextStyle(fontSize: 11, color: Colors.white, fontWeight: FontWeight.w600),
                        ),
                      ],
                    ),
                  ),
                ),
                Positioned(
                  top: 8,
                  right: 8,
                  child: IconButton.filled(
                    tooltip: 'Quitar foto',
                    onPressed: () => setState(() {
                      _photoBytes = null;
                      _photoDataUrl = null;
                    }),
                    style: IconButton.styleFrom(
                      backgroundColor: Colors.black.withValues(alpha: 0.65),
                      foregroundColor: Colors.white,
                      visualDensity: VisualDensity.compact,
                    ),
                    icon: const Icon(LucideIcons.x, size: 16),
                  ),
                ),
              ],
            ),
          ],
          const SizedBox(height: 16),
          MobileSignaturePad(
            controller: _signatureController,
            height: 165,
            label: 'Firma electrónica de recepción',
          ),
          const SizedBox(height: 14),
          TextField(
            key: const Key('arrival-observations-input'),
            controller: _observationsController,
            maxLines: 2,
            textInputAction: TextInputAction.done,
            decoration: const InputDecoration(
              labelText: 'Observaciones de entrega (opcional)',
              hintText: 'Ej. Material descargado completo en portería / sin novedades',
              prefixIcon: Icon(LucideIcons.messageSquare, size: 18),
            ),
          ),
          if (_validationError != null) ...[
            const SizedBox(height: 12),
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
              decoration: BoxDecoration(
                color: SilkColors.danger.withValues(alpha: 0.10),
                borderRadius: BorderRadius.circular(12),
                border: Border.all(color: SilkColors.danger.withValues(alpha: 0.35)),
              ),
              child: Row(
                children: [
                  const Icon(LucideIcons.triangleAlert, size: 16, color: SilkColors.danger),
                  const SizedBox(width: 8),
                  Expanded(
                    child: Text(
                      _validationError!,
                      style: const TextStyle(fontSize: 12.5, color: SilkColors.danger, fontWeight: FontWeight.w600),
                    ),
                  ),
                ],
              ),
            ),
          ],
          const SizedBox(height: 18),
          FilledButton.icon(
            key: const Key('confirm-arrival-submit-btn'),
            onPressed: _exporting ? null : () => unawaited(_submit()),
            style: FilledButton.styleFrom(
              backgroundColor: SilkColors.success,
              minimumSize: const Size.fromHeight(52),
            ),
            icon: _exporting
                ? const SizedBox(
                    width: 18,
                    height: 18,
                    child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white),
                  )
                : const Icon(LucideIcons.checkCheck, size: 20),
            label: Text(
              _exporting ? 'Guardando confirmación...' : 'Confirmar llegada y cerrar ruta',
              style: const TextStyle(fontSize: 15.5, fontWeight: FontWeight.w700),
            ),
          ),
        ],
      ),
    );
  }
}
