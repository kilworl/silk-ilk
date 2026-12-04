import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../../../core/utils/formatters.dart';
import '../../../auth/presentation/controllers/auth_controller.dart';
import '../../../catalog/presentation/controllers/catalog_providers.dart';
import '../../domain/entities/asset.dart';
import '../../domain/entities/movement_type.dart';
import '../controllers/asset_providers.dart';
import '../widgets/status_chip.dart';

/// Paso 2: ficha del activo con los movimientos permitidos según su estado.
class AssetDetailPage extends ConsumerWidget {
  const AssetDetailPage({required this.assetId, super.key});

  final String assetId;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final asset = ref.watch(assetProvider(assetId));
    return Scaffold(
      appBar: AppBar(title: const Text('Ficha del activo')),
      body: asset.when(
        loading: () => const Center(child: CircularProgressIndicator()),
        error: (e, _) => Center(
          child: Padding(padding: const EdgeInsets.all(24), child: Text('$e')),
        ),
        data: (a) => _AssetDetail(asset: a),
      ),
    );
  }
}

class _AssetDetail extends ConsumerWidget {
  const _AssetDetail({required this.asset});

  final Asset asset;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final catalog = ref.watch(catalogProvider).value;
    final role = ref.watch(authControllerProvider).value?.user.role;
    final history = ref.watch(assetHistoryProvider(asset.id));
    final allowed = catalog?.allowedFor(asset.status) ?? MovementType.allowedFor(asset.status);

    return RefreshIndicator(
      onRefresh: () async {
        ref.invalidate(assetProvider(asset.id));
        ref.invalidate(assetHistoryProvider(asset.id));
      },
      child: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          Text(asset.code, style: const TextStyle(fontFamily: 'monospace', fontSize: 16, letterSpacing: 1.5)),
          const SizedBox(height: 4),
          Text(asset.name, style: Theme.of(context).textTheme.headlineSmall),
          const SizedBox(height: 8),
          Row(children: [StatusChip(asset.status), const SizedBox(width: 8), Text(asset.type.label)]),
          const SizedBox(height: 16),
          _Fact('Proyecto', catalog?.project(asset.currentProjectId)?.display ?? '—'),
          _Fact('Responsable', catalog?.person(asset.currentResponsibleId)?.name ?? '—'),
          _Fact('Ubicación', asset.location ?? '—'),
          _Fact('Marca / serial', [asset.brand, asset.serial].whereType<String>().join(' · ').ifEmpty('—')),
          _Fact('Último movimiento', formatDateTime(asset.lastMovementAt)),
          const SizedBox(height: 16),
          if (role?.canRegisterMovements ?? false)
            for (final type in allowed)
              Padding(
                padding: const EdgeInsets.only(bottom: 8),
                child: FilledButton(
                  key: Key('move-${type.apiValue}'),
                  onPressed: () => context.push('/assets/${asset.id}/move/${type.apiValue}'),
                  child: Text(type.label),
                ),
              ),
          const SizedBox(height: 16),
          Text('Historial', style: Theme.of(context).textTheme.titleMedium),
          history.when(
            loading: () => const Padding(padding: EdgeInsets.all(16), child: LinearProgressIndicator()),
            error: (e, _) =>
                Padding(padding: const EdgeInsets.all(8), child: Text('Historial no disponible: $e')),
            data: (items) => items.isEmpty
                ? const Padding(padding: EdgeInsets.all(8), child: Text('Sin movimientos.'))
                : Column(
                    children: [
                      for (final m in items)
                        ListTile(
                          contentPadding: EdgeInsets.zero,
                          leading: const Icon(Icons.history),
                          title: Text(catalog?.movementType(m.type.apiValue).label ?? m.type.label),
                          subtitle: Text(
                            [
                              formatDateTime(m.occurredAt),
                              catalog?.project(m.toProjectId ?? m.fromProjectId)?.name,
                              catalog?.person(m.responsibleId)?.name,
                              m.location,
                            ].whereType<String>().join(' · '),
                          ),
                        ),
                    ],
                  ),
          ),
        ],
      ),
    );
  }
}

class _Fact extends StatelessWidget {
  const _Fact(this.label, this.value);

  final String label;
  final String value;

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.symmetric(vertical: 6),
    child: Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        SizedBox(
          width: 140,
          child: Text(label, style: const TextStyle(color: Colors.black54)),
        ),
        Expanded(
          child: Text(value, style: const TextStyle(fontWeight: FontWeight.w600)),
        ),
      ],
    ),
  );
}

extension on String {
  String ifEmpty(String fallback) => isEmpty ? fallback : this;
}
