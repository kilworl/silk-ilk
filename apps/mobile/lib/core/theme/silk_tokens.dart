import 'package:material_ui/material_ui.dart';

import '../../features/assets/domain/entities/movement_category.dart';
import 'app_theme.dart';

/// Color + ícono por familia de movimiento (tokens compartidos con el panel web).
class CategoryStyle {
  const CategoryStyle(this.color, this.icon);

  final Color color;
  final IconData icon;

  Color get soft => color.withValues(alpha: 0.12);
}

abstract final class SilkTokens {
  static const categories = <MovementCategory, CategoryStyle>{
    MovementCategory.salida: CategoryStyle(Color(0xFF2563EB), Icons.north_east),
    MovementCategory.devolucion: CategoryStyle(Color(0xFF10B981), Icons.undo),
    MovementCategory.traslado: CategoryStyle(Color(0xFF8B5CF6), Icons.swap_horiz),
    MovementCategory.mantenimiento: CategoryStyle(Color(0xFFF59E0B), Icons.build_outlined),
    MovementCategory.prestamo: CategoryStyle(Color(0xFF06B6D4), Icons.handshake_outlined),
    MovementCategory.baja: CategoryStyle(Color(0xFF64748B), Icons.archive_outlined),
    MovementCategory.perdida: CategoryStyle(Color(0xFFE11D48), Icons.search_off),
    MovementCategory.recuperacion: CategoryStyle(Color(0xFF14B8A6), Icons.restore),
    MovementCategory.dano: CategoryStyle(Color(0xFFF97316), Icons.warning_amber_rounded),
    MovementCategory.inspeccion: CategoryStyle(Color(0xFF6366F1), Icons.fact_check_outlined),
    MovementCategory.otro: CategoryStyle(Color(0xFFD946EF), Icons.radio_button_checked),
  };

  static CategoryStyle forCode(String code) => categories[MovementCategory.of(code)]!;

  static const alertSinDevolver = SilkColors.danger;
  static const alertUsoProlongado = SilkColors.orange;
  static const alertMantenimiento = SilkColors.warning;

  static List<BoxShadow> get softShadow => [
    BoxShadow(
      color: const Color(0xFF0F172A).withValues(alpha: 0.06),
      blurRadius: 18,
      offset: const Offset(0, 6),
    ),
  ];
}
