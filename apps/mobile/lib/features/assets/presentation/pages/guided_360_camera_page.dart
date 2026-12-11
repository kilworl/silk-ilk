import 'dart:async';
import 'dart:io';
import 'dart:math' as math;

import 'package:camera/camera.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';
import 'package:sensors_plus/sensors_plus.dart';

import '../../../../core/theme/app_theme.dart';
import '../controllers/guided_360_controller.dart';
import 'inspection_360_viewer_page.dart';

const _kStepDegrees = 45.0;
const _kReadyThreshold = 36.0;

const _kAngleNames = [
  'Frente (0°)',
  'Frente-Der (45°)',
  'Lado Der (90°)',
  'Atrás-Der (135°)',
  'Parte Trasera (180°)',
  'Atrás-Izq (225°)',
  'Lado Izq (270°)',
  'Cierre (315°)',
];

/// Cámara en vivo 360° con guía direccional real por giroscopio:
/// te indica literalmente hacia dónde moverte alrededor del objeto, vibra cuando
/// llegas al siguiente ángulo (45°) y te deja previsualizar el modelo 360° al instante.
class Guided360CameraPage extends ConsumerStatefulWidget {
  const Guided360CameraPage({
    required this.assetId,
    required this.assetName,
    super.key,
  });

  final String assetId;
  final String assetName;

  @override
  ConsumerState<Guided360CameraPage> createState() =>
      _Guided360CameraPageState();
}

class _Guided360CameraPageState extends ConsumerState<Guided360CameraPage> {
  CameraController? _camera;
  bool _initializing = true;
  String? _cameraError;
  bool _capturing = false;
  bool _flashOn = false;
  bool _flashBlink = false;
  bool _showGhost = true;

  // Giroscopio: mide cuánto giraste/caminaste alrededor del objeto desde la foto anterior
  StreamSubscription<GyroscopeEvent>? _gyroSub;
  DateTime? _lastGyroAt;
  double _turnedDeg = 0;
  bool _didHapticReady = false;

  @override
  void initState() {
    super.initState();
    _initCamera();
    _startGyro();
  }

  void _startGyro() {
    _gyroSub = gyroscopeEventStream().listen(
      (event) {
        final now = DateTime.now();
        final prev = _lastGyroAt;
        _lastGyroAt = now;
        if (prev == null) return;
        final dt = now.difference(prev).inMicroseconds / 1e6;
        if (dt <= 0 || dt > 0.25) return;
        // En vertical, girar alrededor del objeto rota alrededor del eje Y del teléfono (rad/s -> grados).
        final deltaDeg = event.y.abs() * (180 / math.pi) * dt;
        if (deltaDeg < 0.08) return; // filtra ruido mínimo de la mano
        final next = (_turnedDeg + deltaDeg).clamp(0.0, 90.0);
        if (!mounted) return;
        final becameReady = !_didHapticReady && next >= _kReadyThreshold;
        if (becameReady) {
          _didHapticReady = true;
          HapticFeedback.mediumImpact();
        }
        setState(() => _turnedDeg = next);
      },
      onError: (_) {
        // Si el dispositivo no tiene giroscopio, el usuario igual puede tomar las fotos manualmente.
      },
    );
  }

  void _resetTurnTracker() {
    _turnedDeg = 0;
    _didHapticReady = false;
    _lastGyroAt = null;
  }

  Future<void> _initCamera() async {
    try {
      final cameras = await availableCameras();
      if (cameras.isEmpty) {
        if (mounted) {
          setState(() {
            _initializing = false;
            _cameraError =
                'No se encontró cámara disponible en este dispositivo.';
          });
        }
        return;
      }
      final back = cameras.firstWhere(
        (c) => c.lensDirection == CameraLensDirection.back,
        orElse: () => cameras.first,
      );
      final ctrl = CameraController(
        back,
        ResolutionPreset.high,
        enableAudio: false,
        imageFormatGroup: ImageFormatGroup.jpeg,
      );
      await ctrl.initialize();
      if (!mounted) {
        await ctrl.dispose();
        return;
      }
      setState(() {
        _camera = ctrl;
        _initializing = false;
      });
    } on Object catch (_) {
      if (mounted) {
        setState(() {
          _initializing = false;
          _cameraError =
              'No se pudo iniciar la cámara en vivo. Revisa los permisos de cámara.';
        });
      }
    }
  }

  @override
  void dispose() {
    _gyroSub?.cancel();
    _camera?.dispose();
    super.dispose();
  }

  Future<void> _toggleFlash() async {
    final cam = _camera;
    if (cam == null || !cam.value.isInitialized) return;
    try {
      final next = !_flashOn;
      await cam.setFlashMode(next ? FlashMode.torch : FlashMode.off);
      if (mounted) setState(() => _flashOn = next);
    } on Object {
      // Ignorar si no soporta linterna en preview.
    }
  }

  Future<void> _shoot() async {
    final cam = _camera;
    if (_capturing || cam == null || !cam.value.isInitialized) return;
    HapticFeedback.lightImpact();
    setState(() {
      _capturing = true;
      _flashBlink = true;
    });
    Future.delayed(const Duration(milliseconds: 110), () {
      if (mounted) setState(() => _flashBlink = false);
    });
    try {
      final file = await cam.takePicture();
      if (!mounted) return;
      await ref
          .read(guided360Provider(widget.assetId).notifier)
          .addPhotoPath(file.path);
      if (mounted) setState(_resetTurnTracker);
    } on Object {
      if (mounted) {
        ScaffoldMessenger.maybeOf(context)?.showSnackBar(
          const SnackBar(
            content: Text('No se pudo capturar la foto. Intenta de nuevo.'),
          ),
        );
      }
    } finally {
      if (mounted) setState(() => _capturing = false);
    }
  }

  void _openPreview(List<String> shots) {
    Navigator.of(context).push(
      MaterialPageRoute<void>(
        builder: (_) => Inspection360ViewerPage(
          assetName: widget.assetName,
          localPaths: shots,
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    ref.listen(guided360Provider(widget.assetId), (previous, next) {
      if (previous?.phase != Guided360Phase.done &&
          next.phase == Guided360Phase.done) {
        ref.invalidate(assetInspection360Provider(widget.assetId));
        if (Navigator.of(context).canPop()) Navigator.of(context).pop(true);
      }
    });

    final state = ref.watch(guided360Provider(widget.assetId));
    final controller = ref.read(guided360Provider(widget.assetId).notifier);
    final shots = state.shots;
    final stepIdx = shots.length;
    final completed = stepIdx >= guided360TargetShots;
    final isFirst = stepIdx == 0;
    final angleReady = isFirst || completed || _turnedDeg >= _kReadyThreshold;
    final turnProgress = (_turnedDeg / _kStepDegrees).clamp(0.0, 1.0);
    final angleLabel = stepIdx < _kAngleNames.length
        ? _kAngleNames[stepIdx]
        : 'Ángulo extra';

    return Scaffold(
      backgroundColor: Colors.black,
      body: Stack(
        fit: StackFit.expand,
        children: [
          // 1. Vista previa de cámara en vivo
          if (_camera != null && _camera!.value.isInitialized)
            Center(child: CameraPreview(_camera!))
          else if (_initializing)
            const Center(
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  CircularProgressIndicator(color: Colors.white),
                  SizedBox(height: 12),
                  Text(
                    'Iniciando cámara 360°…',
                    style: TextStyle(color: Colors.white70),
                  ),
                ],
              ),
            )
          else
            Center(
              child: Padding(
                padding: const EdgeInsets.all(28),
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    const Icon(
                      LucideIcons.cameraOff,
                      color: Colors.white70,
                      size: 42,
                    ),
                    const SizedBox(height: 12),
                    Text(
                      _cameraError ?? 'Cámara no disponible.',
                      textAlign: TextAlign.center,
                      style: const TextStyle(color: Colors.white, fontSize: 15),
                    ),
                    const SizedBox(height: 16),
                    FilledButton.icon(
                      onPressed: state.busy ? null : controller.takePhoto,
                      icon: const Icon(LucideIcons.camera, size: 18),
                      label: const Text('Usar cámara del sistema'),
                    ),
                  ],
                ),
              ),
            ),

          // 2. Silueta fantasma semitransparente de la foto anterior (para alinear el tamaño y centro)
          if (_showGhost &&
              shots.isNotEmpty &&
              _camera != null &&
              _camera!.value.isInitialized)
            IgnorePointer(
              child: Opacity(
                opacity: 0.22,
                child: Image.file(File(shots.last), fit: BoxFit.cover),
              ),
            ),

          // 3. Marco limpio de 4 esquinas (sin círculo que estorbe): verde cuando ya giraste 45°
          if (_camera != null && _camera!.value.isInitialized)
            IgnorePointer(
              child: CustomPaint(
                painter: _CornerFramePainter(ready: angleReady),
              ),
            ),

          // Destello breve al disparar
          if (_flashBlink)
            IgnorePointer(
              child: Container(color: Colors.white.withValues(alpha: 0.35)),
            ),

          // 4. Barra superior + Guía direccional grande en vivo
          SafeArea(
            child: Align(
              alignment: Alignment.topCenter,
              child: Padding(
                padding: const EdgeInsets.fromLTRB(14, 10, 14, 0),
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Row(
                      children: [
                        _CircleIconBtn(
                          icon: LucideIcons.x,
                          tooltip: 'Cerrar',
                          onTap: state.phase == Guided360Phase.uploading
                              ? null
                              : () => Navigator.of(context).pop(false),
                        ),
                        const SizedBox(width: 8),
                        Expanded(
                          child: Container(
                            padding: const EdgeInsets.symmetric(
                              horizontal: 14,
                              vertical: 8,
                            ),
                            decoration: BoxDecoration(
                              color: Colors.black.withValues(alpha: 0.65),
                              borderRadius: BorderRadius.circular(999),
                              border: Border.all(color: Colors.white24),
                            ),
                            child: Column(
                              children: [
                                Text(
                                  widget.assetName,
                                  maxLines: 1,
                                  overflow: TextOverflow.ellipsis,
                                  style: const TextStyle(
                                    color: Colors.white,
                                    fontWeight: FontWeight.w700,
                                    fontSize: 13.5,
                                  ),
                                ),
                                Text(
                                  completed
                                      ? '¡8 de 8 listos! Toca Ver 360° o Guardar'
                                      : 'Foto ${stepIdx + 1} de $guided360TargetShots · $angleLabel',
                                  style: TextStyle(
                                    color: completed
                                        ? const Color(0xFF4ADE80)
                                        : const Color(0xFF93C5FD),
                                    fontWeight: FontWeight.w600,
                                    fontSize: 11.5,
                                  ),
                                ),
                              ],
                            ),
                          ),
                        ),
                        const SizedBox(width: 8),
                        _CircleIconBtn(
                          icon: LucideIcons.layers,
                          tooltip: 'Silueta guía',
                          active: _showGhost,
                          onTap: () => setState(() => _showGhost = !_showGhost),
                        ),
                        const SizedBox(width: 6),
                        _CircleIconBtn(
                          icon: _flashOn ? LucideIcons.zap : LucideIcons.zapOff,
                          tooltip: 'Linterna',
                          active: _flashOn,
                          onTap: _toggleFlash,
                        ),
                      ],
                    ),
                    const SizedBox(height: 10),

                    // Guía direccional literal (impulsada por giroscopio)
                    Container(
                      width: double.infinity,
                      padding: const EdgeInsets.symmetric(
                        horizontal: 14,
                        vertical: 10,
                      ),
                      decoration: BoxDecoration(
                        color:
                            (angleReady
                                    ? const Color(0xFF15803D)
                                    : Colors.black)
                                .withValues(alpha: 0.78),
                        borderRadius: BorderRadius.circular(16),
                        border: Border.all(
                          color: angleReady
                              ? const Color(0xFF4ADE80)
                              : Colors.white24,
                          width: 1.5,
                        ),
                      ),
                      child: Column(
                        children: [
                          Row(
                            mainAxisAlignment: MainAxisAlignment.center,
                            children: [
                              Icon(
                                completed
                                    ? LucideIcons.circleCheck
                                    : isFirst
                                    ? LucideIcons.focus
                                    : angleReady
                                    ? LucideIcons.circleCheck
                                    : LucideIcons.moveRight,
                                color: angleReady
                                    ? const Color(0xFF86EFAC)
                                    : const Color(0xFF60A5FA),
                                size: 20,
                              ),
                              const SizedBox(width: 8),
                              Flexible(
                                child: Text(
                                  completed
                                      ? '¡Vuelta completa! Ya puedes ver el modelo o guardar'
                                      : isFirst
                                      ? 'Centra el objeto en el marco y toma la 1ª foto'
                                      : angleReady
                                      ? '¡Posición lista! Centra el objeto y toma la foto'
                                      : 'Camina un paso a la derecha → (${_turnedDeg.round()}° / 45°)',
                                  textAlign: TextAlign.center,
                                  style: const TextStyle(
                                    color: Colors.white,
                                    fontWeight: FontWeight.w700,
                                    fontSize: 13,
                                  ),
                                ),
                              ),
                            ],
                          ),
                          if (!isFirst && !completed) ...[
                            const SizedBox(height: 8),
                            ClipRRect(
                              borderRadius: BorderRadius.circular(999),
                              child: LinearProgressIndicator(
                                value: turnProgress,
                                minHeight: 6,
                                backgroundColor: Colors.white24,
                                valueColor: AlwaysStoppedAnimation<Color>(
                                  angleReady
                                      ? const Color(0xFF4ADE80)
                                      : const Color(0xFF3B82F6),
                                ),
                              ),
                            ),
                          ],
                        ],
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ),

          // 5. Panel inferior: miniaturas, Ver 360°, disparador y Guardar
          Align(
            alignment: Alignment.bottomCenter,
            child: Container(
              decoration: BoxDecoration(
                gradient: LinearGradient(
                  begin: Alignment.topCenter,
                  end: Alignment.bottomCenter,
                  colors: [
                    Colors.transparent,
                    Colors.black.withValues(alpha: 0.78),
                    Colors.black.withValues(alpha: 0.94),
                  ],
                ),
              ),
              child: SafeArea(
                top: false,
                child: Padding(
                  padding: const EdgeInsets.fromLTRB(16, 16, 16, 16),
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      if (state.error != null) ...[
                        Container(
                          margin: const EdgeInsets.only(bottom: 10),
                          padding: const EdgeInsets.symmetric(
                            horizontal: 12,
                            vertical: 9,
                          ),
                          decoration: BoxDecoration(
                            color: const Color(
                              0xFF991B1B,
                            ).withValues(alpha: 0.92),
                            borderRadius: BorderRadius.circular(12),
                            border: Border.all(
                              color: const Color(
                                0xFFFCA5A5,
                              ).withValues(alpha: 0.4),
                            ),
                          ),
                          child: Row(
                            children: [
                              const Icon(
                                LucideIcons.circleAlert,
                                color: Colors.white,
                                size: 18,
                              ),
                              const SizedBox(width: 8),
                              Expanded(
                                child: Text(
                                  state.error!,
                                  style: const TextStyle(
                                    color: Colors.white,
                                    fontSize: 12.5,
                                  ),
                                ),
                              ),
                            ],
                          ),
                        ),
                      ],
                      if (state.phase == Guided360Phase.uploading &&
                          state.progress != null) ...[
                        Container(
                          margin: const EdgeInsets.only(bottom: 10),
                          padding: const EdgeInsets.symmetric(
                            horizontal: 14,
                            vertical: 8,
                          ),
                          decoration: BoxDecoration(
                            color: SilkColors.primary.withValues(alpha: 0.9),
                            borderRadius: BorderRadius.circular(999),
                          ),
                          child: Row(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              const SizedBox.square(
                                dimension: 14,
                                child: CircularProgressIndicator(
                                  strokeWidth: 2,
                                  color: Colors.white,
                                ),
                              ),
                              const SizedBox(width: 8),
                              Text(
                                state.progress!,
                                style: const TextStyle(
                                  color: Colors.white,
                                  fontSize: 12.5,
                                  fontWeight: FontWeight.w600,
                                ),
                              ),
                            ],
                          ),
                        ),
                      ],
                      if (shots.isNotEmpty) ...[
                        Row(
                          children: [
                            Expanded(
                              child: SizedBox(
                                height: 54,
                                child: ListView.separated(
                                  scrollDirection: Axis.horizontal,
                                  itemCount: shots.length,
                                  separatorBuilder: (_, _) =>
                                      const SizedBox(width: 8),
                                  itemBuilder: (_, i) => Stack(
                                    children: [
                                      ClipRRect(
                                        borderRadius: BorderRadius.circular(10),
                                        child: Image.file(
                                          File(shots[i]),
                                          width: 54,
                                          height: 54,
                                          fit: BoxFit.cover,
                                          cacheWidth: 120,
                                        ),
                                      ),
                                      Positioned(
                                        right: 2,
                                        bottom: 2,
                                        child: Container(
                                          padding: const EdgeInsets.symmetric(
                                            horizontal: 4,
                                            vertical: 1,
                                          ),
                                          decoration: BoxDecoration(
                                            color: Colors.black.withValues(
                                              alpha: 0.72,
                                            ),
                                            borderRadius: BorderRadius.circular(
                                              5,
                                            ),
                                          ),
                                          child: Text(
                                            '${i + 1}',
                                            style: const TextStyle(
                                              color: Colors.white,
                                              fontSize: 9.5,
                                              fontWeight: FontWeight.w700,
                                            ),
                                          ),
                                        ),
                                      ),
                                    ],
                                  ),
                                ),
                              ),
                            ),
                            if (shots.length >= guided360MinShots) ...[
                              const SizedBox(width: 10),
                              OutlinedButton.icon(
                                style: OutlinedButton.styleFrom(
                                  foregroundColor: Colors.white,
                                  side: const BorderSide(
                                    color: Color(0xFF60A5FA),
                                  ),
                                  backgroundColor: Colors.black.withValues(
                                    alpha: 0.55,
                                  ),
                                  minimumSize: const Size(98, 44),
                                  padding: const EdgeInsets.symmetric(
                                    horizontal: 10,
                                  ),
                                ),
                                onPressed: () => _openPreview(shots),
                                icon: const Icon(
                                  LucideIcons.rotate3d,
                                  size: 16,
                                ),
                                label: const Text(
                                  'Ver 360°',
                                  style: TextStyle(fontSize: 12),
                                ),
                              ),
                            ],
                          ],
                        ),
                        const SizedBox(height: 14),
                      ],
                      Row(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          SizedBox(
                            width: 96,
                            child: shots.isNotEmpty && !state.busy
                                ? Align(
                                    alignment: Alignment.centerLeft,
                                    child: _CircleIconBtn(
                                      icon: LucideIcons.undo2,
                                      tooltip: 'Deshacer última foto',
                                      onTap: () {
                                        controller.undoLast();
                                        setState(_resetTurnTracker);
                                      },
                                    ),
                                  )
                                : const SizedBox.shrink(),
                          ),

                          // Disparador principal (verde cuando ya giraste 45° a la posición ideal)
                          GestureDetector(
                            onTap: (state.busy || _capturing || _camera == null)
                                ? null
                                : _shoot,
                            child: AnimatedContainer(
                              duration: const Duration(milliseconds: 140),
                              width: 74,
                              height: 74,
                              padding: const EdgeInsets.all(4),
                              decoration: BoxDecoration(
                                shape: BoxShape.circle,
                                border: Border.all(
                                  color: angleReady
                                      ? const Color(0xFF4ADE80)
                                      : Colors.white,
                                  width: 3.5,
                                ),
                              ),
                              child: Container(
                                decoration: BoxDecoration(
                                  shape: BoxShape.circle,
                                  color: _capturing
                                      ? Colors.white54
                                      : angleReady
                                      ? const Color(0xFF22C55E)
                                      : Colors.white,
                                ),
                                child: Icon(
                                  LucideIcons.camera,
                                  color: angleReady
                                      ? Colors.white
                                      : Colors.black87,
                                  size: 28,
                                ),
                              ),
                            ),
                          ),

                          // Botón Guardar 360°
                          SizedBox(
                            width: 96,
                            child: shots.length >= guided360MinShots
                                ? Align(
                                    alignment: Alignment.centerRight,
                                    child: ElevatedButton(
                                      style: ElevatedButton.styleFrom(
                                        backgroundColor: state.error != null
                                            ? const Color(0xFFF59E0B)
                                            : const Color(0xFF22C55E),
                                        foregroundColor: Colors.white,
                                        minimumSize: const Size(86, 44),
                                        padding: const EdgeInsets.symmetric(
                                          horizontal: 12,
                                        ),
                                        shape: RoundedRectangleBorder(
                                          borderRadius: BorderRadius.circular(
                                            999,
                                          ),
                                        ),
                                      ),
                                      onPressed: state.canSave
                                          ? controller.save
                                          : null,
                                      child: Text(
                                        state.error != null
                                            ? 'Reintentar'
                                            : 'Guardar',
                                        style: const TextStyle(
                                          fontWeight: FontWeight.w700,
                                          fontSize: 13,
                                        ),
                                      ),
                                    ),
                                  )
                                : Center(
                                    child: Text(
                                      'Mín. $guided360MinShots',
                                      style: const TextStyle(
                                        color: Colors.white54,
                                        fontSize: 11.5,
                                      ),
                                    ),
                                  ),
                          ),
                        ],
                      ),
                    ],
                  ),
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _CircleIconBtn extends StatelessWidget {
  const _CircleIconBtn({
    required this.icon,
    required this.tooltip,
    this.onTap,
    this.active = false,
  });

  final IconData icon;
  final String tooltip;
  final VoidCallback? onTap;
  final bool active;

  @override
  Widget build(BuildContext context) => Tooltip(
    message: tooltip,
    child: InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(999),
      child: Container(
        width: 42,
        height: 42,
        decoration: BoxDecoration(
          shape: BoxShape.circle,
          color: active
              ? SilkColors.primary
              : Colors.black.withValues(alpha: 0.6),
          border: Border.all(color: Colors.white24),
        ),
        child: Icon(icon, color: Colors.white, size: 19),
      ),
    ),
  );
}

/// Marco limpio de 4 esquinas para encuadrar el objeto sin taparlo con círculos.
class _CornerFramePainter extends CustomPainter {
  const _CornerFramePainter({required this.ready});

  final bool ready;

  @override
  void paint(Canvas canvas, Size size) {
    final boxSize = math.min(size.width, size.height) * 0.64;
    final left = (size.width - boxSize) / 2;
    final top = size.height * 0.45 - boxSize / 2;
    final right = left + boxSize;
    final bottom = top + boxSize;
    const corner = 26.0;

    final paint = Paint()
      ..color = ready
          ? const Color(0xFF4ADE80)
          : Colors.white.withValues(alpha: 0.78)
      ..style = PaintingStyle.stroke
      ..strokeWidth = ready ? 3.5 : 2.5
      ..strokeCap = StrokeCap.round;

    // 4 esquinas limpias
    canvas.drawPath(
      Path()
        ..moveTo(left, top + corner)
        ..lineTo(left, top)
        ..lineTo(left + corner, top)
        ..moveTo(right - corner, top)
        ..lineTo(right, top)
        ..lineTo(right, top + corner)
        ..moveTo(left, bottom - corner)
        ..lineTo(left, bottom)
        ..lineTo(left + corner, bottom)
        ..moveTo(right - corner, bottom)
        ..lineTo(right, bottom)
        ..lineTo(right, bottom - corner),
      paint,
    );

    // Punto central diminuto para centrar el objeto
    canvas.drawCircle(
      Offset(size.width / 2, size.height * 0.45),
      3,
      Paint()
        ..color = (ready ? const Color(0xFF4ADE80) : Colors.white).withValues(
          alpha: 0.7,
        ),
    );
  }

  @override
  bool shouldRepaint(covariant _CornerFramePainter oldDelegate) =>
      oldDelegate.ready != ready;
}
