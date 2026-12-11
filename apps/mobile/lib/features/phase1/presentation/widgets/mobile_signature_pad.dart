import 'dart:convert';
import 'dart:ui' as ui;

import 'package:flutter/gestures.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

import '../../../../core/theme/app_theme.dart';

/// Controlador de firma táctil con exportación PNG en formato `data:image/png;base64,...`
/// compatible al 100% con el lienzo HTML5 del Panel Web.
class MobileSignatureController extends ChangeNotifier {
  final List<List<Offset>> _strokes = <List<Offset>>[];
  Size _canvasSize = const Size(320, 160);

  List<List<Offset>> get strokes => List.unmodifiable(_strokes);

  bool get isEmpty => _strokes.every((stroke) => stroke.isEmpty);

  bool get hasSignature => !isEmpty;

  void updateCanvasSize(Size size) {
    if (size.width > 0 && size.height > 0) {
      _canvasSize = size;
    }
  }

  void startStroke(Offset point) {
    _strokes.add(<Offset>[point]);
    notifyListeners();
  }

  void appendPoint(Offset point) {
    if (_strokes.isEmpty) {
      _strokes.add(<Offset>[point]);
    } else {
      _strokes.last.add(point);
    }
    notifyListeners();
  }

  void clear() {
    if (_strokes.isEmpty) return;
    _strokes.clear();
    notifyListeners();
  }

  /// Exporta los trazos actuales como Data URI PNG (`data:image/png;base64,...`).
  Future<String?> toPngDataUrl({int width = 600, int height = 220}) async {
    if (isEmpty) return null;

    final recorder = ui.PictureRecorder();
    final canvas = Canvas(recorder, Rect.fromLTWH(0, 0, width.toDouble(), height.toDouble()));

    // Fondo blanco limpio para visibilidad en reportes y actas PDF.
    canvas.drawRect(Rect.fromLTWH(0, 0, width.toDouble(), height.toDouble()), Paint()..color = Colors.white);

    final srcWidth = _canvasSize.width > 0 ? _canvasSize.width : width.toDouble();
    final srcHeight = _canvasSize.height > 0 ? _canvasSize.height : height.toDouble();
    final scaleX = width / srcWidth;
    final scaleY = height / srcHeight;

    final strokePaint = Paint()
      ..color = SilkColors.ink
      ..strokeWidth = 3.2
      ..strokeCap = StrokeCap.round
      ..strokeJoin = StrokeJoin.round
      ..style = PaintingStyle.stroke
      ..isAntiAlias = true;

    final dotPaint = Paint()
      ..color = SilkColors.ink
      ..style = PaintingStyle.fill
      ..isAntiAlias = true;

    for (final stroke in _strokes) {
      if (stroke.isEmpty) continue;
      if (stroke.length == 1) {
        final p = stroke.first;
        canvas.drawCircle(Offset(p.dx * scaleX, p.dy * scaleY), 1.8, dotPaint);
        continue;
      }
      final path = Path()..moveTo(stroke.first.dx * scaleX, stroke.first.dy * scaleY);
      for (var i = 1; i < stroke.length; i++) {
        final p = stroke[i];
        path.lineTo(p.dx * scaleX, p.dy * scaleY);
      }
      canvas.drawPath(path, strokePaint);
    }

    final picture = recorder.endRecording();
    final image = await picture.toImage(width, height);
    try {
      final byteData = await image.toByteData(format: ui.ImageByteFormat.png);
      if (byteData == null) return null;
      final bytes = byteData.buffer.asUint8List();
      return 'data:image/png;base64,${base64Encode(bytes)}';
    } finally {
      image.dispose();
    }
  }
}

/// Lienzo táctil nativo de Flutter para captura de firma en obra.
class MobileSignaturePad extends StatelessWidget {
  const MobileSignaturePad({
    required this.controller,
    super.key,
    this.height = 170,
    this.label = 'Firma digital de recepción',
  });

  final MobileSignatureController controller;
  final double height;
  final String label;

  @override
  Widget build(BuildContext context) {
    return ListenableBuilder(
      listenable: controller,
      builder: (context, _) {
        final signed = controller.hasSignature;
        return Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Row(
              children: [
                const Icon(LucideIcons.penTool, size: 16, color: SilkColors.primary),
                const SizedBox(width: 6),
                Expanded(
                  child: Text(
                    label,
                    style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w700, color: SilkColors.ink),
                  ),
                ),
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                  decoration: BoxDecoration(
                    color: (signed ? SilkColors.success : SilkColors.muted).withValues(alpha: 0.12),
                    borderRadius: BorderRadius.circular(999),
                  ),
                  child: Text(
                    signed ? 'Firma lista' : 'Pendiente',
                    style: TextStyle(
                      fontSize: 11,
                      fontWeight: FontWeight.w700,
                      color: signed ? SilkColors.success : SilkColors.muted,
                    ),
                  ),
                ),
                const SizedBox(width: 6),
                TextButton.icon(
                  key: const Key('signature-clear-btn'),
                  onPressed: signed ? controller.clear : null,
                  icon: const Icon(LucideIcons.eraser, size: 15),
                  label: const Text('Limpiar'),
                  style: TextButton.styleFrom(
                    visualDensity: VisualDensity.compact,
                    padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 8),
            LayoutBuilder(
              builder: (context, constraints) {
                final size = Size(constraints.maxWidth, height);
                controller.updateCanvasSize(size);
                return ClipRRect(
                  borderRadius: BorderRadius.circular(16),
                  child: Container(
                    height: height,
                    decoration: BoxDecoration(
                      color: Colors.white,
                      borderRadius: BorderRadius.circular(16),
                      border: Border.all(
                        color: signed ? SilkColors.primary.withValues(alpha: 0.5) : SilkColors.border,
                        width: signed ? 1.5 : 1.2,
                      ),
                    ),
                    child: GestureDetector(
                      key: const Key('signature-canvas'),
                      behavior: HitTestBehavior.opaque,
                      dragStartBehavior: DragStartBehavior.down,
                      onPanStart: (details) => controller.startStroke(_clamp(details.localPosition, size)),
                      onPanUpdate: (details) => controller.appendPoint(_clamp(details.localPosition, size)),
                      child: Stack(
                        fit: StackFit.expand,
                        children: [
                          if (!signed)
                            Center(
                              child: Column(
                                mainAxisSize: MainAxisSize.min,
                                children: [
                                  Icon(
                                    LucideIcons.signature,
                                    size: 28,
                                    color: SilkColors.muted.withValues(alpha: 0.45),
                                  ),
                                  const SizedBox(height: 6),
                                  Text(
                                    'Firma aquí con tu dedo',
                                    style: TextStyle(
                                      fontSize: 13,
                                      fontWeight: FontWeight.w500,
                                      color: SilkColors.muted.withValues(alpha: 0.75),
                                    ),
                                  ),
                                ],
                              ),
                            ),
                          Positioned(
                            left: 20,
                            right: 20,
                            bottom: 26,
                            child: IgnorePointer(
                              child: Container(height: 1, color: SilkColors.border.withValues(alpha: 0.8)),
                            ),
                          ),
                          CustomPaint(
                            size: size,
                            painter: _SignaturePainter(strokes: controller.strokes),
                          ),
                        ],
                      ),
                    ),
                  ),
                );
              },
            ),
          ],
        );
      },
    );
  }

  Offset _clamp(Offset offset, Size size) =>
      Offset(offset.dx.clamp(0.0, size.width), offset.dy.clamp(0.0, size.height));
}

class _SignaturePainter extends CustomPainter {
  const _SignaturePainter({required this.strokes});

  final List<List<Offset>> strokes;

  @override
  void paint(Canvas canvas, Size size) {
    final strokePaint = Paint()
      ..color = SilkColors.ink
      ..strokeWidth = 2.8
      ..strokeCap = StrokeCap.round
      ..strokeJoin = StrokeJoin.round
      ..style = PaintingStyle.stroke
      ..isAntiAlias = true;

    final dotPaint = Paint()
      ..color = SilkColors.ink
      ..style = PaintingStyle.fill
      ..isAntiAlias = true;

    for (final stroke in strokes) {
      if (stroke.isEmpty) continue;
      if (stroke.length == 1) {
        canvas.drawCircle(stroke.first, 1.6, dotPaint);
        continue;
      }
      final path = Path()..moveTo(stroke.first.dx, stroke.first.dy);
      for (var i = 1; i < stroke.length; i++) {
        path.lineTo(stroke[i].dx, stroke[i].dy);
      }
      canvas.drawPath(path, strokePaint);
    }
  }

  @override
  bool shouldRepaint(covariant _SignaturePainter oldDelegate) => true;
}
