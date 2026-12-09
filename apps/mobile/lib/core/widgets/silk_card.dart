import 'package:material_ui/material_ui.dart';

import '../theme/silk_tokens.dart';

/// Tarjeta blanca redondeada con sombra suave (estilo de los mockups).
class SilkCard extends StatelessWidget {
  const SilkCard({required this.child, this.padding = const EdgeInsets.all(16), this.onTap, super.key});

  final Widget child;
  final EdgeInsetsGeometry padding;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) => Container(
    decoration: BoxDecoration(
      color: Colors.white,
      borderRadius: BorderRadius.circular(20),
      boxShadow: SilkTokens.softShadow,
    ),
    child: Material(
      color: Colors.transparent,
      child: InkWell(
        borderRadius: BorderRadius.circular(20),
        onTap: onTap,
        child: Padding(padding: padding, child: child),
      ),
    ),
  );
}

/// Logo "S" de SILK.
class SilkLogo extends StatelessWidget {
  const SilkLogo({this.size = 44, super.key});

  final double size;

  @override
  Widget build(BuildContext context) => Container(
    width: size,
    height: size,
    alignment: Alignment.center,
    decoration: BoxDecoration(
      gradient: const LinearGradient(colors: [Color(0xFF3B82F6), Color(0xFF1D4ED8)]),
      borderRadius: BorderRadius.circular(size * 0.3),
      boxShadow: [
        BoxShadow(
          color: const Color(0xFF2563EB).withValues(alpha: 0.35),
          blurRadius: 16,
          offset: const Offset(0, 6),
        ),
      ],
    ),
    child: Text(
      'S',
      style: TextStyle(color: Colors.white, fontSize: size * 0.55, fontWeight: FontWeight.w800),
    ),
  );
}
