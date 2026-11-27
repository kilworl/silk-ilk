import 'package:material_ui/material_ui.dart';

import '../../domain/entities/asset.dart';

class StatusChip extends StatelessWidget {
  const StatusChip(this.status, {super.key});

  final AssetStatus status;

  static Color colorFor(AssetStatus s) => switch (s) {
    AssetStatus.disponible => const Color(0xFF047857),
    AssetStatus.enUso => const Color(0xFF0369A1),
    AssetStatus.mantenimiento => const Color(0xFFB45309),
    AssetStatus.baja => const Color(0xFF475569),
  };

  @override
  Widget build(BuildContext context) {
    final color = colorFor(status);
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
      decoration: BoxDecoration(
        color: color.withValues(alpha: 0.1),
        borderRadius: BorderRadius.circular(999),
        border: Border.all(color: color.withValues(alpha: 0.3)),
      ),
      child: Text(
        status.label,
        style: TextStyle(color: color, fontWeight: FontWeight.w600, fontSize: 12),
      ),
    );
  }
}
