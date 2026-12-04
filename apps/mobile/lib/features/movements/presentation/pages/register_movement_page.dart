import 'dart:io';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:image_picker/image_picker.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../../assets/domain/entities/asset.dart';
import '../../../assets/domain/entities/movement_type.dart';
import '../../../assets/presentation/controllers/asset_providers.dart';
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
      appBar: AppBar(title: Text(type.label)),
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
              type: widget.type,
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
                ? '${widget.type.label} registrada ✔'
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
    final type = widget.type;
    final showProject = type.projectRule != FieldRule.hidden;
    final showResponsible = type.responsibleRule != FieldRule.hidden;
    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        Text('${widget.asset.code} · ${widget.asset.name}', style: Theme.of(context).textTheme.titleMedium),
        if (type.description != null) ...[
          const SizedBox(height: 4),
          Text(type.description!, style: const TextStyle(color: Colors.black54)),
        ],
        const SizedBox(height: 16),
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
        const SizedBox(height: 12),
        TextField(
          controller: _notes,
          maxLines: 3,
          decoration: const InputDecoration(labelText: 'Comentario (opcional)'),
        ),
        const SizedBox(height: 8),
        const Text(
          'Se guardan automáticamente la fecha, la hora, tu usuario y la ubicación GPS.',
          style: TextStyle(color: Colors.black54),
        ),
        const SizedBox(height: 16),
        Text(
          type.requiresPhotos ? 'Evidencias (obligatoria al menos 1, hasta 5)' : 'Evidencias (hasta 5 fotos)',
          style: Theme.of(context).textTheme.titleSmall,
        ),
        const SizedBox(height: 8),
        Wrap(
          spacing: 8,
          runSpacing: 8,
          children: [
            for (final path in _photos)
              Stack(
                children: [
                  Image.file(File(path), width: 72, height: 72, fit: BoxFit.cover),
                  Positioned(
                    right: 0,
                    child: IconButton(
                      icon: const Icon(Icons.close, size: 18),
                      onPressed: () => setState(() => _photos.remove(path)),
                    ),
                  ),
                ],
              ),
            if (_photos.length < 5) ...[
              OutlinedButton.icon(
                onPressed: () => _addPhoto(ImageSource.camera),
                icon: const Icon(Icons.photo_camera),
                label: const Text('Cámara'),
              ),
              OutlinedButton.icon(
                onPressed: () => _addPhoto(ImageSource.gallery),
                icon: const Icon(Icons.photo_library),
                label: const Text('Galería'),
              ),
            ],
          ],
        ),
        const SizedBox(height: 24),
        FilledButton(
          key: const Key('save-movement'),
          onPressed: _saving ? null : _save,
          child: Text(_saving ? 'Guardando…' : 'Guardar'),
        ),
      ],
    );
  }
}
