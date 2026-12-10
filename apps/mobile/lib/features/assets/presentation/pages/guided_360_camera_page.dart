import 'dart:io';
import 'dart:math' as math;

import 'package:camera/camera.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

import '../../../../core/theme/app_theme.dart';
import '../controllers/guided_360_controller.dart';

const _kGuidedAngles = [
  (deg: 0, label: 'Frente'),
  (deg: 45, label: 'Frente-Der'),
  (deg: 90, label: 'Lado Der'),
  (deg: 135, label: 'Atrás-Der'),
  (deg: 180, label: 'Trasera'),
  (deg: 225, label: 'Atrás-Izq'),
  (deg: 270, label: 'Lado Izq'),
  (deg: 315, label: 'Cierre'),
];

/// Pantalla completa de cámara en vivo con retícula central y anillo orbital de 8 puntos (0°–315°).
class Guided360CameraPage extends ConsumerStatefulWidget {
  const Guided360CameraPage({required this.assetId, required this.assetName, super.key});

  final String assetId;
  final String assetName;

  @override
  ConsumerState<Guided360CameraPage> createState() => _Guided360CameraPageState();
}

class _Guided360CameraPageState extends ConsumerState<Guided360CameraPage> {
  CameraController? _camera;
  bool _initializing = true;
  String? _cameraError;
  bool _capturing = false;
  bool _flashOn = false;
  bool _flashBlink = false;

  @override
  void initState() {
    super.initState();
    _initCamera();
  }

  Future<void> _initCamera() async {
    try {
      final cameras = await availableCameras();
      if (cameras.isEmpty) {
        if (mounted) {
          setState(() {
            _initializing = false;
            _cameraError = 'No se encontró cámara disponible en este dispositivo.';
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
          _cameraError = 'No se pudo iniciar la cámara en vivo. Revisa los permisos de cámara.';
        });
      }
    }
  }

  @override
  void dispose() {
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
      // Algunos dispositivos no soportan linterna en preview; se ignora sin romper el flujo.
    }
  }

  Future<void> _shoot() async {
    final cam = _camera;
    if (_capturing || cam == null || !cam.value.isInitialized) return;
    setState(() {
      _capturing = true;
      _flashBlink = true;
    });
    Future.delayed(const Duration(milliseconds: 120), () {
      if (mounted) setState(() => _flashBlink = false);
    });
    try {
      final file = await cam.takePicture();
      if (!mounted) return;
      await ref.read(guided360Provider(widget.assetId).notifier).addPhotoPath(file.path);
    } on Object {
      if (mounted) {
        ScaffoldMessenger.maybeOf(context)?.showSnackBar(
          const SnackBar(content: Text('No se pudo capturar la foto. Intenta de nuevo.')),
        );
      }
    } finally {
      if (mounted) setState(() => _capturing = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    ref.listen(guided360Provider(widget.assetId), (previous, next) {
      if (previous?.phase != Guided360Phase.done && next.phase == Guided360Phase.done) {
        if (Navigator.of(context).canPop()) Navigator.of(context).pop(true);
      }
    });

    final state = ref.watch(guided360Provider(widget.assetId));
    final controller = ref.read(guided360Provider(widget.assetId).notifier);
    final shots = state.shots;
    final stepIdx = shots.length;
    final completed = stepIdx >= guided360TargetShots;
    final currentAngle = stepIdx < _kGuidedAngles.length ? _kGuidedAngles[stepIdx] : null;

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
                  Text('Iniciando cámara 360°…', style: TextStyle(color: Colors.white70)),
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
                    const Icon(LucideIcons.cameraOff, color: Colors.white70, size: 42),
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

          // 2. Superposición AR en vivo: anillo orbital de 8 puntos de ángulo + retícula central
          if (_camera != null && _camera!.value.isInitialized)
            IgnorePointer(
              child: CustomPaint(
                painter: _Orbital360Painter(
                  capturedCount: shots.length,
                  targetCount: guided360TargetShots,
                ),
              ),
            ),

          // Destello breve al disparar
          if (_flashBlink)
            IgnorePointer(child: Container(color: Colors.white.withValues(alpha: 0.35))),

          // 3. Barra superior con instrucciones del ángulo actual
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
                        const SizedBox(width: 10),
                        Expanded(
                          child: Container(
                            padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
                            decoration: BoxDecoration(
                              color: Colors.black.withValues(alpha: 0.62),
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
                                      ? '¡Vuelta completa! (${shots.length} ángulos)'
                                      : 'Ángulo ${stepIdx + 1}/$guided360TargetShots · ${currentAngle!.label} (${currentAngle.deg}°)',
                                  style: TextStyle(
                                    color: completed ? const Color(0xFF4ADE80) : const Color(0xFF93C5FD),
                                    fontWeight: FontWeight.w600,
                                    fontSize: 12,
                                  ),
                                ),
                              ],
                            ),
                          ),
                        ),
                        const SizedBox(width: 10),
                        _CircleIconBtn(
                          icon: _flashOn ? LucideIcons.zap : LucideIcons.zapOff,
                          tooltip: 'Linterna',
                          active: _flashOn,
                          onTap: _toggleFlash,
                        ),
                      ],
                    ),
                    const SizedBox(height: 8),
                    Container(
                      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
                      decoration: BoxDecoration(
                        color: Colors.black.withValues(alpha: 0.55),
                        borderRadius: BorderRadius.circular(12),
                      ),
                      child: Text(
                        completed
                            ? 'Toca Guardar para subir tu modelo 360° o agrega un ángulo extra.'
                            : stepIdx == 0
                            ? 'Centra el objeto dentro del círculo y toma el ángulo 0°'
                            : 'Gira 45° alrededor del objeto hacia el punto azul (${currentAngle!.deg}°)',
                        textAlign: TextAlign.center,
                        style: const TextStyle(color: Colors.white, fontSize: 12),
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ),

          // 4. Panel inferior: miniaturas, error/progreso, disparador y botón guardar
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
                          padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 9),
                          decoration: BoxDecoration(
                            color: const Color(0xFF991B1B).withValues(alpha: 0.92),
                            borderRadius: BorderRadius.circular(12),
                            border: Border.all(color: const Color(0xFFFCA5A5).withValues(alpha: 0.4)),
                          ),
                          child: Row(
                            children: [
                              const Icon(LucideIcons.circleAlert, color: Colors.white, size: 18),
                              const SizedBox(width: 8),
                              Expanded(
                                child: Text(
                                  state.error!,
                                  style: const TextStyle(color: Colors.white, fontSize: 12.5),
                                ),
                              ),
                            ],
                          ),
                        ),
                      ],
                      if (state.phase == Guided360Phase.uploading && state.progress != null) ...[
                        Container(
                          margin: const EdgeInsets.only(bottom: 10),
                          padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
                          decoration: BoxDecoration(
                            color: SilkColors.primary.withValues(alpha: 0.88),
                            borderRadius: BorderRadius.circular(999),
                          ),
                          child: Row(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              const SizedBox.square(
                                dimension: 14,
                                child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white),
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
                        SizedBox(
                          height: 56,
                          child: ListView.separated(
                            scrollDirection: Axis.horizontal,
                            itemCount: shots.length,
                            separatorBuilder: (_, _) => const SizedBox(width: 8),
                            itemBuilder: (_, i) {
                              final deg = i < _kGuidedAngles.length ? '${_kGuidedAngles[i].deg}°' : '+';
                              return Stack(
                                children: [
                                  ClipRRect(
                                    borderRadius: BorderRadius.circular(10),
                                    child: Image.file(
                                      File(shots[i]),
                                      width: 56,
                                      height: 56,
                                      fit: BoxFit.cover,
                                      cacheWidth: 120,
                                    ),
                                  ),
                                  Positioned(
                                    right: 2,
                                    bottom: 2,
                                    child: Container(
                                      padding: const EdgeInsets.symmetric(horizontal: 4, vertical: 1),
                                      decoration: BoxDecoration(
                                        color: Colors.black.withValues(alpha: 0.72),
                                        borderRadius: BorderRadius.circular(5),
                                      ),
                                      child: Text(
                                        deg,
                                        style: const TextStyle(
                                          color: Colors.white,
                                          fontSize: 9.5,
                                          fontWeight: FontWeight.w700,
                                        ),
                                      ),
                                    ),
                                  ),
                                ],
                              );
                            },
                          ),
                        ),
                        const SizedBox(height: 14),
                      ],
                      Row(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          // Deshacer última foto
                          SizedBox(
                            width: 96,
                            child: shots.isNotEmpty && !state.busy
                                ? Align(
                                    alignment: Alignment.centerLeft,
                                    child: _CircleIconBtn(
                                      icon: LucideIcons.undo2,
                                      tooltip: 'Deshacer última foto',
                                      onTap: controller.undoLast,
                                    ),
                                  )
                                : const SizedBox.shrink(),
                          ),

                          // Botón disparador principal
                          GestureDetector(
                            onTap: (state.busy || _capturing || _camera == null) ? null : _shoot,
                            child: AnimatedContainer(
                              duration: const Duration(milliseconds: 120),
                              width: 74,
                              height: 74,
                              padding: const EdgeInsets.all(4),
                              decoration: BoxDecoration(
                                shape: BoxShape.circle,
                                border: Border.all(
                                  color: completed ? const Color(0xFF4ADE80) : Colors.white,
                                  width: 3.5,
                                ),
                              ),
                              child: Container(
                                decoration: BoxDecoration(
                                  shape: BoxShape.circle,
                                  color: _capturing
                                      ? Colors.white54
                                      : completed
                                      ? const Color(0xFF22C55E)
                                      : Colors.white,
                                ),
                                child: Icon(
                                  LucideIcons.camera,
                                  color: completed ? Colors.white : Colors.black87,
                                  size: 28,
                                ),
                              ),
                            ),
                          ),

                          // Botón Guardar 360° (activo desde 4 vistas)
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
                                        padding: const EdgeInsets.symmetric(horizontal: 12),
                                        shape: RoundedRectangleBorder(
                                          borderRadius: BorderRadius.circular(999),
                                        ),
                                      ),
                                      onPressed: state.canSave ? controller.save : null,
                                      child: Text(
                                        state.error != null ? 'Reintentar' : 'Guardar',
                                        style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 13),
                                      ),
                                    ),
                                  )
                                : Center(
                                    child: Text(
                                      'Mín. $guided360MinShots',
                                      style: const TextStyle(color: Colors.white54, fontSize: 11.5),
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
  const _CircleIconBtn({required this.icon, required this.tooltip, this.onTap, this.active = false});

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
        width: 44,
        height: 44,
        decoration: BoxDecoration(
          shape: BoxShape.circle,
          color: active ? SilkColors.primary : Colors.black.withValues(alpha: 0.6),
          border: Border.all(color: Colors.white24),
        ),
        child: Icon(icon, color: Colors.white, size: 20),
      ),
    ),
  );
}

/// Dibuja sobre la cámara en vivo el círculo orbital 360° con los 8 puntos de ángulo (0°–315°)
/// y la retícula central para encuadrar el objeto siempre a la misma distancia.
class _Orbital360Painter extends CustomPainter {
  const _Orbital360Painter({required this.capturedCount, required this.targetCount});

  final int capturedCount;
  final int targetCount;

  @override
  void paint(Canvas canvas, Size size) {
    final center = Offset(size.width / 2, size.height * 0.45);
    final radius = math.min(size.width, size.height) * 0.34;

    // 1. Anillo guía sutil alrededor del objeto
    final ringPaint = Paint()
      ..color = Colors.white.withValues(alpha: 0.28)
      ..style = PaintingStyle.stroke
      ..strokeWidth = 2;
    canvas.drawCircle(center, radius, ringPaint);

    // 2. Retícula central de encuadre (cruz + marco suave)
    final crossPaint = Paint()
      ..color = Colors.white.withValues(alpha: 0.55)
      ..strokeWidth = 1.6;
    canvas.drawLine(Offset(center.dx - 14, center.dy), Offset(center.dx + 14, center.dy), crossPaint);
    canvas.drawLine(Offset(center.dx, center.dy - 14), Offset(center.dx, center.dy + 14), crossPaint);

    // 3. Arco de progreso completado
    if (capturedCount > 0) {
      final sweep = (math.min(capturedCount, targetCount) / targetCount) * math.pi * 2;
      final progressPaint = Paint()
        ..color = const Color(0xFF4ADE80).withValues(alpha: 0.85)
        ..style = PaintingStyle.stroke
        ..strokeWidth = 3.5
        ..strokeCap = StrokeCap.round;
      canvas.drawArc(
        Rect.fromCircle(center: center, radius: radius),
        -math.pi / 2,
        sweep,
        false,
        progressPaint,
      );
    }

    // 4. Los 8 puntos de ángulo (0°, 45°, 90°, ..., 315°) alrededor del objeto
    for (var i = 0; i < targetCount; i++) {
      final angle = -math.pi / 2 + (i / targetCount) * math.pi * 2;
      final pt = Offset(center.dx + math.cos(angle) * radius, center.dy + math.sin(angle) * radius);
      final done = i < capturedCount;
      final current = i == capturedCount;

      if (current) {
        // Halo brillante para el ángulo que toca tomar ahora
        canvas.drawCircle(
          pt,
          15,
          Paint()..color = const Color(0xFF3B82F6).withValues(alpha: 0.38),
        );
        canvas.drawCircle(pt, 9.5, Paint()..color = const Color(0xFF3B82F6));
        canvas.drawCircle(
          pt,
          9.5,
          Paint()
            ..color = Colors.white
            ..style = PaintingStyle.stroke
            ..strokeWidth = 2.2,
        );
      } else if (done) {
        canvas.drawCircle(pt, 8.5, Paint()..color = const Color(0xFF22C55E));
        canvas.drawCircle(
          pt,
          8.5,
          Paint()
            ..color = Colors.white
            ..style = PaintingStyle.stroke
            ..strokeWidth = 1.8,
        );
      } else {
        canvas.drawCircle(pt, 6.5, Paint()..color = Colors.black.withValues(alpha: 0.55));
        canvas.drawCircle(
          pt,
          6.5,
          Paint()
            ..color = Colors.white.withValues(alpha: 0.72)
            ..style = PaintingStyle.stroke
            ..strokeWidth = 1.6,
        );
      }

      // Etiqueta de grados afuera del punto
      final deg = ((i / targetCount) * 360).round();
      final labelPos = Offset(
        center.dx + math.cos(angle) * (radius + 24),
        center.dy + math.sin(angle) * (radius + 24),
      );
      final tp = TextPainter(
        text: TextSpan(
          text: '$deg°',
          style: TextStyle(
            color: current
                ? const Color(0xFF93C5FD)
                : done
                ? const Color(0xFF86EFAC)
                : Colors.white.withValues(alpha: 0.75),
            fontSize: current ? 12 : 10.5,
            fontWeight: current || done ? FontWeight.w700 : FontWeight.w500,
            shadows: const [Shadow(color: Colors.black, blurRadius: 4)],
          ),
        ),
        textDirection: TextDirection.ltr,
      )..layout();
      tp.paint(canvas, Offset(labelPos.dx - tp.width / 2, labelPos.dy - tp.height / 2));
    }
  }

  @override
  bool shouldRepaint(covariant _Orbital360Painter oldDelegate) =>
      oldDelegate.capturedCount != capturedCount || oldDelegate.targetCount != targetCount;
}
