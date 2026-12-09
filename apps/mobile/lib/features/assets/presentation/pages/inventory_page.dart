import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../../../core/widgets/silk_card.dart';
import '../../../movements/presentation/widgets/sync_banner.dart';
import '../../domain/entities/asset.dart';
import '../controllers/asset_providers.dart';
import '../widgets/status_chip.dart';

class InventoryPage extends ConsumerWidget {
  const InventoryPage({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final inventory = ref.watch(inventoryProvider);
    final filter = ref.watch(inventoryFilterProvider);

    return Scaffold(
      appBar: AppBar(
        title: const Text('Activos'),
        actions: [
          IconButton(
            tooltip: 'Escanear QR',
            icon: const Icon(Icons.qr_code_scanner),
            onPressed: () => context.push('/scan'),
          ),
        ],
      ),
      body: Column(
        children: [
          const SyncBanner(),
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 12, 16, 4),
            // La clave cambia si la búsqueda llega desde Inicio, así el campo la muestra.
            child: TextFormField(
              key: ValueKey('search-${filter.search ?? ''}'),
              initialValue: filter.search,
              textInputAction: TextInputAction.search,
              decoration: const InputDecoration(
                prefixIcon: Icon(Icons.search),
                hintText: 'Código, nombre o marca',
              ),
              onFieldSubmitted: ref.read(inventoryFilterProvider.notifier).setSearch,
            ),
          ),
          SizedBox(
            height: 48,
            child: ListView(
              scrollDirection: Axis.horizontal,
              padding: const EdgeInsets.symmetric(horizontal: 12),
              children: [
                _FilterChip(label: 'Todos', selected: filter.status == null, onTap: () => _status(ref, null)),
                for (final s in AssetStatus.values.where((s) => s != AssetStatus.baja))
                  _FilterChip(label: s.label, selected: filter.status == s, onTap: () => _status(ref, s)),
              ],
            ),
          ),
          Expanded(
            child: RefreshIndicator(
              onRefresh: () => ref.refresh(inventoryProvider.future),
              child: inventory.when(
                loading: () => const Center(child: CircularProgressIndicator()),
                error: (e, _) => ListView(
                  children: [Padding(padding: const EdgeInsets.all(24), child: Text('$e'))],
                ),
                data: (assets) => assets.isEmpty
                    ? ListView(
                        children: const [Padding(padding: EdgeInsets.all(24), child: Text('Sin activos.'))],
                      )
                    : ListView.separated(
                        padding: const EdgeInsets.fromLTRB(16, 8, 16, 24),
                        itemCount: assets.length,
                        separatorBuilder: (_, _) => const SizedBox(height: 10),
                        itemBuilder: (_, i) => _AssetTile(assets[i]),
                      ),
              ),
            ),
          ),
        ],
      ),
    );
  }

  void _status(WidgetRef ref, AssetStatus? s) => ref.read(inventoryFilterProvider.notifier).setStatus(s);
}

class _FilterChip extends StatelessWidget {
  const _FilterChip({required this.label, required this.selected, required this.onTap});

  final String label;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.symmetric(horizontal: 4),
    child: ChoiceChip(label: Text(label), selected: selected, onSelected: (_) => onTap()),
  );
}

class _AssetTile extends StatelessWidget {
  const _AssetTile(this.asset);

  final Asset asset;

  @override
  Widget build(BuildContext context) => SilkCard(
    padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
    onTap: () => context.push('/assets/${asset.id}'),
    child: ListTile(
      contentPadding: const EdgeInsets.symmetric(horizontal: 8),
      leading: Container(
        width: 44,
        height: 44,
        decoration: BoxDecoration(
          color: StatusChip.colorFor(asset.status).withValues(alpha: 0.1),
          borderRadius: BorderRadius.circular(12),
        ),
        child: Icon(Icons.qr_code_2, color: StatusChip.colorFor(asset.status)),
      ),
      title: Text(asset.name, style: const TextStyle(fontWeight: FontWeight.w600)),
      subtitle: Text('${asset.code} · ${asset.location ?? 'Sin ubicación'}'),
      trailing: StatusChip(asset.status),
    ),
  );
}
