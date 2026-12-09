import 'package:material_ui/material_ui.dart';

import '../../domain/entities/asset.dart';

class StatusChip extends StatelessWidget {
  const StatusChip(this.status, {super.key});

  final AssetStatus status;

  static Color colorFor(AssetStatus s) => switch (s) {
    AssetStatus.disponible => const Color(0xFF16A34A),
    AssetStatus.enUso => const Color(0xFF2563EB),
    AssetStatus.prestado => const Color(0xFF0891B2),
    AssetStatus.mantenimiento => const Color(0xFFD97706),
    AssetStatus.danado => const Color(0xFFEA580C),
    AssetStatus.perdido => const Color(0xFFE11D48),
    AssetStatus.baja => const Color(0xFF64748B),
  };

  @override
  Widget build(BuildContext context) {
    final color = colorFor(status);
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
      decoration: BoxDecoration(
        color: color.withValues(alpha: 0.12),
        borderRadius: BorderRadius.circular(999),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Container(
            width: 6,
            height: 6,
            decoration: BoxDecoration(color: color, shape: BoxShape.circle),
          ),
          const SizedBox(width: 6),
          Text(
            status.label,
            style: TextStyle(color: color, fontWeight: FontWeight.w600, fontSize: 12),
          ),
        ],
      ),
    );
  }
}
