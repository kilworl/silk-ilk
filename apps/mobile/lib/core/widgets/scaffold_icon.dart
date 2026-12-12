import 'package:material_ui/material_ui.dart';

/// Icono vectorial propio de un andamio tubular de 2 niveles:
/// parantes, largueros, cruces en X, plataformas y placas base.
class ScaffoldIcon extends StatelessWidget {
  const ScaffoldIcon({super.key, this.size = 24, this.color = const Color(0xFFEA580C), this.accent});

  final double size;
  final Color color;

  /// Color de las plataformas (por defecto, el mismo con transparencia).
  final Color? accent;

  @override
  Widget build(BuildContext context) => SizedBox(
    width: size,
    height: size,
    child: CustomPaint(painter: _ScaffoldPainter(color, accent ?? color.withValues(alpha: 0.85))),
  );
}

class _ScaffoldPainter extends CustomPainter {
  const _ScaffoldPainter(this.color, this.deck);

  final Color color;
  final Color deck;

  @override
  void paint(Canvas canvas, Size s) {
    final w = s.width;
    final h = s.height;
    final stroke = (w / 14).clamp(1.0, 4.0);
    final tube = Paint()
      ..color = color
      ..style = PaintingStyle.stroke
      ..strokeWidth = stroke
      ..strokeCap = StrokeCap.round;
    final brace = Paint()
      ..color = color.withValues(alpha: 0.7)
      ..style = PaintingStyle.stroke
      ..strokeWidth = stroke * 0.6
      ..strokeCap = StrokeCap.round;
    final fill = Paint()..color = deck;

    final xl = w * 0.14;
    final xr = w * 0.86;
    final yBase = h * 0.88;
    final y1 = h * 0.58; // plataforma nivel 1
    final y2 = h * 0.26; // plataforma nivel 2
    final yTop = h * 0.10;

    // Cruces en X por nivel.
    canvas.drawLine(Offset(xl, yBase), Offset(xr, y1), brace);
    canvas.drawLine(Offset(xr, yBase), Offset(xl, y1), brace);
    canvas.drawLine(Offset(xl, y1), Offset(xr, y2), brace);
    canvas.drawLine(Offset(xr, y1), Offset(xl, y2), brace);

    // Parantes (standards).
    canvas.drawLine(Offset(xl, yBase), Offset(xl, yTop), tube);
    canvas.drawLine(Offset(xr, yBase), Offset(xr, yTop), tube);

    // Largueros (ledgers) y barandas superiores.
    canvas.drawLine(Offset(xl, yTop), Offset(xr, yTop), tube);
    canvas.drawLine(Offset(xl, yBase), Offset(xr, yBase), tube);

    // Plataformas de trabajo.
    final deckH = h * 0.065;
    for (final y in [y1, y2]) {
      final r = RRect.fromRectAndRadius(
        Rect.fromLTRB(xl - w * 0.07, y - deckH / 2, xr + w * 0.07, y + deckH / 2),
        Radius.circular(deckH / 2),
      );
      canvas.drawRRect(r, fill);
    }

    // Placas base.
    final plateH = h * 0.05;
    for (final x in [xl, xr]) {
      canvas.drawRRect(
        RRect.fromRectAndRadius(
          Rect.fromCenter(center: Offset(x, yBase + plateH / 2), width: w * 0.2, height: plateH),
          Radius.circular(plateH / 3),
        ),
        Paint()..color = color,
      );
    }
  }

  @override
  bool shouldRepaint(_ScaffoldPainter old) => old.color != color || old.deck != deck;
}

/// Pastilla "Andamio" con el icono vectorial.
class ScaffoldBadge extends StatelessWidget {
  const ScaffoldBadge({super.key, this.compact = false, this.onDark = false});

  final bool compact;
  final bool onDark;

  @override
  Widget build(BuildContext context) {
    const orange = Color(0xFFEA580C);
    final bg = onDark ? Colors.white.withValues(alpha: 0.94) : orange.withValues(alpha: 0.12);
    return Container(
      padding: EdgeInsets.symmetric(horizontal: compact ? 5 : 8, vertical: compact ? 2 : 4),
      decoration: BoxDecoration(color: bg, borderRadius: BorderRadius.circular(999)),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          ScaffoldIcon(size: compact ? 12 : 16),
          SizedBox(width: compact ? 3 : 5),
          Text(
            'Andamio',
            style: TextStyle(
              fontSize: compact ? 9 : 11,
              fontWeight: FontWeight.w800,
              color: const Color(0xFFC2410C),
            ),
          ),
        ],
      ),
    );
  }
}
