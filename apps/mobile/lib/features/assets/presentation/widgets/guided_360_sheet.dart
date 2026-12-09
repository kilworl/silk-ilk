import 'dart:io';

import 'package:flutter_animate/flutter_animate.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:image_picker/image_picker.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';
import 'package:wolt_modal_sheet/wolt_modal_sheet.dart';

import '../../../../core/di/core_providers.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../movements/presentation/controllers/movement_providers.dart';

const _kTargetShots = 8;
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
  WoltModalSheet.show<void>(
    context: context,
    pageListBuilder: (sheetContext) => [
      WoltModalSheetPage(
        hasTopBarLayer: false,
        child: _Guided360Body(assetId: assetId, assetName: assetName, sheetContext: sheetContext),
      ),
    ],
  );
}

class _Guided360Body extends ConsumerStatefulWidget {
  const _Guided360Body({required this.assetId, required this.assetName, required this.sheetContext});

  final String assetId;
  final String assetName;
  final BuildContext sheetContext;

  @override
  ConsumerState<_Guided360Body> createState() => _Guided360BodyState();
}

class _Guided360BodyState extends ConsumerState<_Guided360Body> {
  final _picker = ImagePicker();
  final List<XFile> _shots = [];
  bool _saving = false;
  String? _status;

  Future<void> _takeNextShot() async {
    final photo = await _picker.pickImage(source: ImageSource.camera, imageQuality: 82, maxWidth: 1200);
    if (photo == null || !mounted) return;
    setState(() => _shots.add(photo));
  }

  Future<void> _saveAll() async {
    if (_shots.length < 4 || _saving) return;
    setState(() {
      _saving = true;
      _status = 'Subiendo vistas 360°…';
    });
    try {
      final uploader = ref.read(evidenceUploaderProvider);
      final api = ref.read(apiClientProvider);
      final uploaded = <Map<String, dynamic>>[];

      for (var i = 0; i < _shots.length; i++) {
        if (!mounted) return;
        setState(() => _status = 'Subiendo vista ${i + 1} de ${_shots.length}…');
        final key = await uploader.upload(_shots[i].path);
        uploaded.add({'objectKey': key, 'angleDeg': ((i / _shots.length) * 360).round()});
      }

      await api.dio.put<void>(
        '/assets/${widget.assetId}/inspection-360',
        data: {'frames': uploaded, 'pins': <dynamic>[]},
      );

      if (!mounted) return;
      Navigator.of(widget.sheetContext).pop();
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('Inspección 360° guardada. Ya puedes verla y marcar defectos en la web.'),
        ),
      );
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _saving = false;
        _status = 'Error al subir: $e';
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final nextIdx = _shots.length;
    final nextLabel = nextIdx < _kAngleLabels.length ? _kAngleLabels[nextIdx] : 'Ángulo extra';
    final progress = (_shots.length / _kTargetShots).clamp(0.0, 1.0);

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
                    Text(
                      'Captura 360° guiada',
                      style: const TextStyle(fontSize: 17, fontWeight: FontWeight.w700),
                    ),
                    Text(widget.assetName, style: const TextStyle(fontSize: 13, color: SilkColors.muted)),
                  ],
                ),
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
                  _shots.length >= _kTargetShots
                      ? '¡Vuelta completa! Ya puedes guardar las ${_shots.length} vistas.'
                      : 'Paso ${nextIdx + 1} de $_kTargetShots · $nextLabel',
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
          if (_shots.isNotEmpty) ...[
            const SizedBox(height: 12),
            SizedBox(
              height: 60,
              child: ListView.separated(
                scrollDirection: Axis.horizontal,
                itemCount: _shots.length,
                separatorBuilder: (_, _) => const SizedBox(width: 8),
                itemBuilder: (_, i) => ClipRRect(
                  borderRadius: BorderRadius.circular(10),
                  child: Image.file(File(_shots[i].path), width: 60, height: 60, fit: BoxFit.cover),
                ),
              ),
            ),
          ],
          if (_status != null) ...[
            const SizedBox(height: 10),
            Text(
              _status!,
              style: const TextStyle(fontSize: 12, color: SilkColors.primary, fontWeight: FontWeight.w600),
            ),
          ],
          const SizedBox(height: 16),
          Row(
            children: [
              if (_shots.isNotEmpty && !_saving)
                OutlinedButton(
                  onPressed: () => setState(() => _shots.removeLast()),
                  child: const Icon(LucideIcons.undo2, size: 18),
                ),
              if (_shots.isNotEmpty && !_saving) const SizedBox(width: 8),
              Expanded(
                child: FilledButton.icon(
                  onPressed: _saving ? null : _takeNextShot,
                  icon: const Icon(LucideIcons.camera, size: 18),
                  label: Text(_shots.isEmpty ? 'Tomar 1ª foto (0°)' : 'Tomar siguiente ángulo'),
                ),
              ),
            ],
          ),
          if (_shots.length >= 4) ...[
            const SizedBox(height: 10),
            FilledButton.tonalIcon(
              onPressed: _saving ? null : _saveAll,
              icon: const Icon(LucideIcons.cloudUpload, size: 18),
              label: Text(_saving ? 'Subiendo…' : 'Guardar inspección 360° (${_shots.length} vistas)'),
            ),
          ],
        ],
      ),
    );
  }
}
