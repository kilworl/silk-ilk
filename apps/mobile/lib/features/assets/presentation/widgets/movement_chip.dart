import 'package:material_ui/material_ui.dart';

import '../../../../core/theme/silk_tokens.dart';

/// Chip de tipo de movimiento con el color de su familia. Seleccionable si recibe [onTap].
class MovementChip extends StatelessWidget {
  const MovementChip({required this.code, required this.label, this.selected = false, this.onTap, super.key});

  final String code;
  final String label;
  final bool selected;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    final style = SilkTokens.forCode(code);
    return Material(
      color: selected ? style.color : style.soft,
      borderRadius: BorderRadius.circular(999),
      child: InkWell(
        borderRadius: BorderRadius.circular(999),
        onTap: onTap,
        child: ConstrainedBox(
          constraints: const BoxConstraints(minHeight: 44),
          child: Padding(
            padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
            child: Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                Icon(style.icon, size: 16, color: selected ? Colors.white : style.color),
                const SizedBox(width: 6),
                Flexible(
                  child: Text(
                    label,
                    style: TextStyle(
                      color: selected ? Colors.white : style.color,
                      fontWeight: FontWeight.w600,
                      fontSize: 13.5,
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
}

/// Ícono redondo del tipo de movimiento (listas y cola offline).
class MovementIcon extends StatelessWidget {
  const MovementIcon({required this.code, this.size = 40, super.key});

  final String code;
  final double size;

  @override
  Widget build(BuildContext context) {
    final style = SilkTokens.forCode(code);
    return Container(
      width: size,
      height: size,
      decoration: BoxDecoration(color: style.soft, borderRadius: BorderRadius.circular(size / 3)),
      child: Icon(style.icon, color: style.color, size: size * 0.5),
    );
  }
}
