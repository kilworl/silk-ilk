import 'dart:io';

import 'package:flutter_animate/flutter_animate.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

import '../../../../core/theme/app_theme.dart';
import '../controllers/guided_360_controller.dart';

const _kAngleLabels = [
  'Frente (0°)',
  'Frente-Der (45°)',
  'Lado Der (90°)',
  'Atrás-Der (135°)',
  'Parte Trasera (180°)',
  'Atrás-Izq (225°)',
  'Lado Izq (270°)',
  'Cierre (315°)',
];

/// Abre el asistente guiado de captura 360° para que el operario tome de 4 a 8 fotos en círculo.
void showGuided360Sheet(BuildContext context, {required String assetId, required String assetName}) {
  final messenger = ScaffoldMessenger.maybeOf(context);
  showModalBottomSheet<void>(
    context: context,
    isScrollControlled: true,
    useSafeArea: true,
    showDragHandle: true,
    backgroundColor: Colors.white,
    shape: const RoundedRectangleBorder(borderRadius: BorderRadius.vertical(top: Radius.circular(24))),
    builder: (sheetContext) => SingleChildScrollView(
      padding: EdgeInsets.only(bottom: MediaQuery.viewInsetsOf(sheetContext).bottom),
      child: Guided360Body(
        assetId: assetId,
        assetName: assetName,
        onSaved: () {
          if (Navigator.of(sheetContext).canPop()) Navigator.of(sheetContext).pop();
          messenger?.showSnackBar(
            const SnackBar(
              content: Text('Inspección 360° guardada. Ya puedes verla y marcar defectos en la web.'),
            ),
          );
        },
        onClose: () {
          if (Navigator.of(sheetContext).canPop()) Navigator.of(sheetContext).pop();
        },
      ),
    ),
  );
}

/// Contenido del asistente. Solo pinta el estado del controlador; no hace E/S por su cuenta.
class Guided360Body extends ConsumerWidget {
  const Guided360Body({
    required this.assetId,
    required this.assetName,
    required this.onSaved,
    required this.onClose,
    super.key,
  });

  final String assetId;
  final String assetName;
  final VoidCallback onSaved;
  final VoidCallback onClose;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    ref.listen(guided360Provider(assetId), (previous, next) {
      if (previous?.phase != Guided360Phase.done && next.phase == Guided360Phase.done) onSaved();
    });
    final state = ref.watch(guided360Provider(assetId));
    final controller = ref.read(guided360Provider(assetId).notifier);
    final shots = state.shots;
    final nextLabel = shots.length < _kAngleLabels.length ? _kAngleLabels[shots.length] : 'Ángulo extra';
    final progress = (shots.length / guided360TargetShots).clamp(0.0, 1.0);

    return Padding(
      padding: const EdgeInsets.fromLTRB(20, 12, 20, 28),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            children: [
              Container(
                padding: const EdgeInsets.all(10),
                decoration: BoxDecoration(
                  color: SilkColors.primary.withValues(alpha: 0.12),
                  borderRadius: BorderRadius.circular(14),
                ),
                child: const Icon(LucideIcons.rotate3d, color: SilkColors.primary),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    const Text(
                      'Captura 360° guiada',
                      style: TextStyle(fontSize: 17, fontWeight: FontWeight.w700),
                    ),
                    Text(assetName, style: const TextStyle(fontSize: 13, color: SilkColors.muted)),
                  ],
                ),
              ),
              IconButton(
                key: const Key('guided360-close'),
                tooltip: 'Cerrar',
                // Siempre hay salida; las fotos quedan guardadas como borrador.
                onPressed: state.phase == Guided360Phase.uploading ? null : onClose,
                icon: const Icon(LucideIcons.x),
              ),
            ],
          ),
          const SizedBox(height: 14),
          Container(
            padding: const EdgeInsets.all(12),
            decoration: BoxDecoration(color: SilkColors.background, borderRadius: BorderRadius.circular(14)),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  shots.length >= guided360TargetShots
                      ? '¡Vuelta completa! Ya puedes guardar las ${shots.length} vistas.'
                      : 'Paso ${shots.length + 1} de $guided360TargetShots · $nextLabel',
                  style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 14),
                ),
                const SizedBox(height: 4),
                const Text(
                  'Mantén la misma distancia alrededor del equipo y buena luz para registrar golpes y seriales reales.',
                  style: TextStyle(fontSize: 12, color: SilkColors.muted),
                ),
                const SizedBox(height: 10),
                ClipRRect(
                  borderRadius: BorderRadius.circular(999),
                  child: LinearProgressIndicator(value: progress, minHeight: 7),
                ),
              ],
            ),
          ).animate().fadeIn(duration: 240.ms),
          if (shots.isNotEmpty) ...[
            const SizedBox(height: 12),
            SizedBox(
              height: 60,
              child: ListView.separated(
                scrollDirection: Axis.horizontal,
                itemCount: shots.length,
                separatorBuilder: (_, _) => const SizedBox(width: 8),
                itemBuilder: (_, i) => ClipRRect(
                  borderRadius: BorderRadius.circular(10),
                  child: Image.file(
                    File(shots[i]),
                    width: 60,
                    height: 60,
                    fit: BoxFit.cover,
                    cacheWidth: 120,
                    errorBuilder: (_, _, _) => Container(
                      width: 60,
                      height: 60,
                      color: SilkColors.background,
                      child: const Icon(LucideIcons.imageOff, size: 18, color: SilkColors.muted),
                    ),
                  ),
                ),
              ),
            ),
          ],
          if (state.progress != null && state.phase == Guided360Phase.uploading) ...[
            const SizedBox(height: 10),
            Row(
              children: [
                const SizedBox.square(dimension: 14, child: CircularProgressIndicator(strokeWidth: 2)),
                const SizedBox(width: 8),
                Text(
                  state.progress!,
                  style: const TextStyle(
                    fontSize: 12,
                    color: SilkColors.primary,
                    fontWeight: FontWeight.w600,
                  ),
                ),
              ],
            ),
          ],
          if (state.error != null) ...[
            const SizedBox(height: 10),
            Container(
              key: const Key('guided360-error'),
              padding: const EdgeInsets.all(10),
              decoration: BoxDecoration(
                color: Colors.red.withValues(alpha: 0.08),
                borderRadius: BorderRadius.circular(12),
              ),
              child: Row(
                children: [
                  const Icon(LucideIcons.circleAlert, size: 18, color: Colors.red),
                  const SizedBox(width: 8),
                  Expanded(child: Text(state.error!, style: const TextStyle(fontSize: 12.5))),
                ],
              ),
            ),
          ],
          const SizedBox(height: 16),
          Row(
            children: [
              if (shots.isNotEmpty && !state.busy)
                OutlinedButton(
                  key: const Key('guided360-undo'),
                  style: OutlinedButton.styleFrom(
                    minimumSize: const Size(56, 56),
                    padding: const EdgeInsets.symmetric(horizontal: 14),
                  ),
                  onPressed: controller.undoLast,
                  child: const Icon(LucideIcons.undo2, size: 18),
                ),
              if (shots.isNotEmpty && !state.busy) const SizedBox(width: 8),
              Expanded(
                child: FilledButton.icon(
                  key: const Key('guided360-shot'),
                  onPressed: state.busy ? null : controller.takePhoto,
                  icon: const Icon(LucideIcons.camera, size: 18),
                  label: Text(
                    state.phase == Guided360Phase.capturing
                        ? 'Abriendo cámara…'
                        : shots.isEmpty
                        ? 'Tomar 1ª foto (0°)'
                        : 'Tomar siguiente ángulo',
                  ),
                ),
              ),
            ],
          ),
          if (shots.length >= guided360MinShots) ...[
            const SizedBox(height: 10),
            FilledButton.tonalIcon(
              key: const Key('guided360-save'),
              onPressed: state.canSave ? controller.save : null,
              icon: Icon(state.error != null ? LucideIcons.refreshCw : LucideIcons.cloudUpload, size: 18),
              label: Text(
                state.phase == Guided360Phase.uploading
                    ? 'Subiendo…'
                    : state.error != null
                    ? 'Reintentar guardado (${shots.length} vistas)'
                    : 'Guardar inspección 360° (${shots.length} vistas)',
              ),
            ),
          ],
        ],
      ),
    );
  }
}
