import 'dart:io';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:image_picker/image_picker.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../../assets/domain/entities/asset.dart';
import '../../../assets/domain/entities/movement_type.dart';
import '../../../assets/presentation/controllers/asset_providers.dart';
import '../../../assets/presentation/widgets/movement_chip.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../core/widgets/silk_card.dart';
import '../../../catalog/domain/entities/catalog.dart';
import '../../../catalog/presentation/controllers/catalog_providers.dart';
import '../../domain/entities/pending_movement.dart';
import '../../data/datasources/photo_compressor.dart';
import '../../domain/usecases/register_movement.dart';
import '../controllers/movement_providers.dart';

/// Paso 3: confirmar proyecto/responsable y guardar (con o sin señal).
class RegisterMovementPage extends ConsumerWidget {
  const RegisterMovementPage({required this.assetId, required this.typeCode, super.key});

  final String assetId;

  /// Código del tipo (puede ser uno personalizado del catálogo en caché).
  final String typeCode;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final asset = ref.watch(assetProvider(assetId));
    final catalog = ref.watch(catalogProvider);
    final type = catalog.value?.movementType(typeCode) ?? MovementType.parse(typeCode);
    return Scaffold(
      appBar: AppBar(title: const Text('Registrar movimiento')),
      body: switch ((asset, catalog)) {
        (AsyncData(value: final a), AsyncData(value: final c)) => _MovementForm(
          asset: a,
          catalog: c,
          type: type,
        ),
        (AsyncError(:final error), _) || (_, AsyncError(:final error)) => Center(
          child: Padding(padding: const EdgeInsets.all(24), child: Text('$error')),
        ),
        _ => const Center(child: CircularProgressIndicator()),
      },
    );
  }
}

class _MovementForm extends ConsumerStatefulWidget {
  const _MovementForm({required this.asset, required this.catalog, required this.type});

  final Asset asset;
  final Catalog catalog;
  final MovementType type;

  @override
  ConsumerState<_MovementForm> createState() => _MovementFormState();
}

class _MovementFormState extends ConsumerState<_MovementForm> {
  /// Tipo elegido: arranca con el de la ruta y se puede cambiar entre los permitidos.
  late MovementType _type = widget.type;
  late String? _projectId = widget.asset.currentProjectId;
  late String? _responsibleId = widget.asset.currentResponsibleId;
  final _location = TextEditingController();
  final _notes = TextEditingController();
  final _photos = <String>[];
  bool _saving = false;

  @override
  void dispose() {
    _location.dispose();
    _notes.dispose();
    super.dispose();
  }

  Future<void> _save() async {
    setState(() => _saving = true);
    final messenger = ScaffoldMessenger.of(context);
    try {
      final outcome = await ref
          .read(registerMovementProvider)
          .call(
            RegisterMovementParams(
              asset: widget.asset,
              type: _type,
              projectId: _projectId,
              responsibleId: _responsibleId,
              location: _location.text,
              notes: _notes.text,
              photoPaths: _photos,
            ),
          );
      ref
        ..invalidate(assetProvider(widget.asset.id))
        ..invalidate(assetHistoryProvider(widget.asset.id))
        ..invalidate(inventoryProvider);
      ref.read(syncControllerProvider.notifier).refresh();
      messenger.showSnackBar(
        SnackBar(
          content: Text(
            outcome == SubmitOutcome.synced
                ? '${_type.label} registrada ✔'
                : 'Sin señal: guardado en el celular, se enviará al reconectar.',
          ),
        ),
      );
      if (mounted) context.pop();
    } catch (e) {
      messenger.showSnackBar(SnackBar(content: Text('$e')));
      if (mounted) setState(() => _saving = false);
    }
  }

  Future<void> _addPhoto(ImageSource source) async {
    final picked = await ImagePicker().pickImage(source: source, imageQuality: 85);
    if (picked == null) return;
    final stored = await const PhotoCompressor().persist(picked.path);
    if (mounted) setState(() => _photos.add(stored));
  }

  @override
  Widget build(BuildContext context) {
    final type = _type;
    final showProject = type.projectRule != FieldRule.hidden;
    final showResponsible = type.responsibleRule != FieldRule.hidden;
    final allowed = widget.catalog.allowedFor(widget.asset.status);
    final options = allowed.any((t) => t.apiValue == type.apiValue) ? allowed : [type, ...allowed];
    return ListView(
      padding: const EdgeInsets.all(20),
      children: [
        SilkCard(
          child: Row(
            children: [
              MovementIcon(code: type.apiValue),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(widget.asset.name, style: Theme.of(context).textTheme.titleMedium),
                    Text(
                      widget.asset.code,
                      style: const TextStyle(color: SilkColors.muted, fontFamily: 'monospace'),
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
        const SizedBox(height: 20),
        DropdownButtonFormField<String>(
          key: const Key('movement-type'),
          initialValue: type.apiValue,
          isExpanded: true,
          decoration: const InputDecoration(labelText: 'Tipo de movimiento'),
          items: [for (final t in options) DropdownMenuItem(value: t.apiValue, child: Text(t.label))],
          onChanged: (code) => _select(options, code),
        ),
        const SizedBox(height: 12),
        Wrap(
          spacing: 8,
          runSpacing: 8,
          children: [
            for (final t in options)
              MovementChip(
                code: t.apiValue,
                label: t.label,
                selected: t.apiValue == type.apiValue,
                onTap: () => _select(options, t.apiValue),
              ),
          ],
        ),
        if (type.description != null) ...[
          const SizedBox(height: 8),
          Text(type.description!, style: const TextStyle(color: SilkColors.muted)),
        ],
        const SizedBox(height: 20),
        if (showProject) ...[
          DropdownButtonFormField<String>(
            initialValue: _projectId,
            isExpanded: true,
            decoration: InputDecoration(
              labelText: type.projectRule == FieldRule.required ? 'Proyecto destino' : 'Proyecto (opcional)',
            ),
            items: [
              for (final p in widget.catalog.projects) DropdownMenuItem(value: p.id, child: Text(p.display)),
            ],
            onChanged: (v) => setState(() => _projectId = v),
          ),
          const SizedBox(height: 12),
        ],
        if (showResponsible) ...[
          DropdownButtonFormField<String>(
            initialValue: _responsibleId,
            isExpanded: true,
            decoration: InputDecoration(
              labelText: type.responsibleRule == FieldRule.required
                  ? 'Responsable'
                  : 'Responsable (opcional)',
            ),
            items: [
              for (final p in widget.catalog.people) DropdownMenuItem(value: p.id, child: Text(p.name)),
            ],
            onChanged: (v) => setState(() => _responsibleId = v),
          ),
          const SizedBox(height: 12),
        ],
        TextField(
          controller: _location,
          decoration: const InputDecoration(labelText: 'Ubicación (opcional)', hintText: 'Torre 2, piso 5'),
        ),
        const SizedBox(height: 16),
        _EvidenceBox(
          required: type.requiresPhotos,
          photos: _photos,
          onCamera: _photos.length < 5 ? () => _addPhoto(ImageSource.camera) : null,
          onGallery: _photos.length < 5 ? () => _addPhoto(ImageSource.gallery) : null,
          onRemove: (path) => setState(() => _photos.remove(path)),
        ),
        const SizedBox(height: 16),
        TextField(
          controller: _notes,
          maxLines: 3,
          decoration: const InputDecoration(
            labelText: 'Notas',
            hintText: 'Estado, novedades, observaciones…',
          ),
        ),
        const SizedBox(height: 8),
        const Text(
          'Se guardan automáticamente la fecha, la hora, tu usuario y la ubicación GPS.',
          style: TextStyle(color: SilkColors.muted, fontSize: 12),
        ),
        const SizedBox(height: 20),
        FilledButton(
          key: const Key('save-movement'),
          onPressed: _saving ? null : _save,
          child: Text(_saving ? 'Registrando…' : 'Registrar'),
        ),
      ],
    );
  }

  void _select(List<MovementType> options, String? code) {
    final next = options.where((t) => t.apiValue == code).firstOrNull;
    if (next != null && next.apiValue != _type.apiValue) setState(() => _type = next);
  }
}

/// Recuadro de evidencias: "Adjuntar archivo / Tomar fotos de evidencia".
class _EvidenceBox extends StatelessWidget {
  const _EvidenceBox({
    required this.required,
    required this.photos,
    required this.onCamera,
    required this.onGallery,
    required this.onRemove,
  });

  final bool required;
  final List<String> photos;
  final VoidCallback? onCamera;
  final VoidCallback? onGallery;
  final ValueChanged<String> onRemove;

  @override
  Widget build(BuildContext context) => Container(
    padding: const EdgeInsets.all(16),
    decoration: BoxDecoration(
      color: SilkColors.primary.withValues(alpha: 0.04),
      borderRadius: BorderRadius.circular(18),
      border: Border.all(color: SilkColors.primary.withValues(alpha: 0.35), width: 1.4),
    ),
    child: Column(
      children: [
        InkWell(
          key: const Key('evidence-camera'),
          onTap: onCamera,
          borderRadius: BorderRadius.circular(14),
          child: Padding(
            padding: const EdgeInsets.symmetric(vertical: 8),
            child: Column(
              children: [
                Container(
                  padding: const EdgeInsets.all(14),
                  decoration: BoxDecoration(
                    color: SilkColors.primary.withValues(alpha: 0.12),
                    shape: BoxShape.circle,
                  ),
                  child: const Icon(Icons.photo_camera_outlined, color: SilkColors.primary, size: 30),
                ),
                const SizedBox(height: 8),
                const Text(
                  'Adjuntar archivo / Tomar fotos de evidencia',
                  style: TextStyle(fontWeight: FontWeight.w600),
                ),
                Text(
                  required ? 'Obligatoria al menos 1 foto (máx. 5)' : 'Hasta 5 fotos',
                  style: const TextStyle(color: SilkColors.muted, fontSize: 12),
                ),
              ],
            ),
          ),
        ),
        TextButton.icon(
          onPressed: onGallery,
          icon: const Icon(Icons.photo_library_outlined),
          label: const Text('Elegir de la galería'),
        ),
        if (photos.isNotEmpty)
          Wrap(
            spacing: 8,
            runSpacing: 8,
            children: [
              for (final path in photos)
                Stack(
                  children: [
                    ClipRRect(
                      borderRadius: BorderRadius.circular(12),
                      child: Image.file(File(path), width: 72, height: 72, fit: BoxFit.cover),
                    ),
                    Positioned(
                      right: 0,
                      child: IconButton(
                        icon: const Icon(Icons.close, size: 18),
                        onPressed: () => onRemove(path),
                      ),
                    ),
                  ],
                ),
            ],
          ),
      ],
    ),
  );
}
