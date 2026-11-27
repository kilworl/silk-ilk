import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../../auth/presentation/controllers/auth_controller.dart';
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
        title: const Text('Inventario'),
        actions: [
          IconButton(
            tooltip: 'Cerrar sesión',
            icon: const Icon(Icons.logout),
            onPressed: () => ref.read(authControllerProvider.notifier).logout(),
          ),
        ],
      ),
      floatingActionButton: FloatingActionButton.extended(
        onPressed: () => context.push('/scan'),
        icon: const Icon(Icons.qr_code_scanner),
        label: const Text('Escanear QR'),
      ),
      body: Column(
        children: [
          const SyncBanner(),
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 12, 16, 4),
            child: TextField(
              decoration: const InputDecoration(
                prefixIcon: Icon(Icons.search),
                hintText: 'Código, nombre o marca',
              ),
              onSubmitted: ref.read(inventoryFilterProvider.notifier).setSearch,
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
                        padding: const EdgeInsets.only(bottom: 96),
                        itemCount: assets.length,
                        separatorBuilder: (_, _) => const Divider(height: 1),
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
  Widget build(BuildContext context) => ListTile(
    onTap: () => context.push('/assets/${asset.id}'),
    title: Text(asset.name, style: const TextStyle(fontWeight: FontWeight.w600)),
    subtitle: Text('${asset.code} · ${asset.location ?? 'Sin ubicación'}'),
    trailing: StatusChip(asset.status),
  );
}
