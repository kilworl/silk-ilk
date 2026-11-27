import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../../assets/domain/entities/asset.dart';
import '../../../assets/domain/entities/movement_type.dart';
import '../../../assets/presentation/controllers/asset_providers.dart';
import '../../../catalog/domain/entities/catalog.dart';
import '../../../catalog/presentation/controllers/catalog_providers.dart';
import '../../domain/entities/pending_movement.dart';
import '../../domain/usecases/register_movement.dart';
import '../controllers/movement_providers.dart';

/// Paso 3: confirmar proyecto/responsable y guardar (con o sin señal).
class RegisterMovementPage extends ConsumerWidget {
  const RegisterMovementPage({required this.assetId, required this.type, super.key});

  final String assetId;
  final MovementType type;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final asset = ref.watch(assetProvider(assetId));
    final catalog = ref.watch(catalogProvider);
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

  @override
  Widget build(BuildContext context) {
    final assigns = widget.type.assigns;
    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        Text('${widget.asset.code} · ${widget.asset.name}', style: Theme.of(context).textTheme.titleMedium),
        const SizedBox(height: 16),
        if (assigns) ...[
          DropdownButtonFormField<String>(
            initialValue: _projectId,
            isExpanded: true,
            decoration: const InputDecoration(labelText: 'Proyecto destino'),
            items: [
              for (final p in widget.catalog.projects) DropdownMenuItem(value: p.id, child: Text(p.display)),
            ],
            onChanged: (v) => setState(() => _projectId = v),
          ),
          const SizedBox(height: 12),
          DropdownButtonFormField<String>(
            initialValue: _responsibleId,
            isExpanded: true,
            decoration: const InputDecoration(labelText: 'Responsable'),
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
