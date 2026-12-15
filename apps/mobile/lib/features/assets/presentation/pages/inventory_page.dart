import 'package:flutter_animate/flutter_animate.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';
import 'package:skeletonizer/skeletonizer.dart';

import '../../../../core/error/failure.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../core/widgets/scaffold_icon.dart';
import '../../../../core/widgets/silk_card.dart';
import '../../../auth/domain/entities/user.dart';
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
    final user = ref.watch(authControllerProvider).value?.user;
    final perms = ref.watch(myPermissionsProvider).value ?? {...?user?.permissions};
    final canCreateAsset =
        user != null && (user.role == Role.admin || perms.contains('asset:create'));
    final hasActiveFilter = filter.status != null || (filter.search?.trim().isNotEmpty ?? false);

    return Scaffold(
      appBar: AppBar(
        title: const Text('Inventario'),
        actions: [
          if (canCreateAsset)
            IconButton(
              tooltip: 'Nuevo activo',
              constraints: const BoxConstraints(minWidth: 44, minHeight: 44),
              icon: const Icon(LucideIcons.plus, size: 22),
              onPressed: () => context.push('/assets/new'),
            ),
          IconButton(
            tooltip: 'Filtrar por estado',
            constraints: const BoxConstraints(minWidth: 44, minHeight: 44),
            icon: Badge(
              isLabelVisible: filter.status != null,
              child: const Icon(LucideIcons.slidersHorizontal, size: 20),
            ),
            onPressed: () => _showFilterSheet(context, ref, filter.status),
          ),
          IconButton(
            tooltip: 'Escanear código QR',
            constraints: const BoxConstraints(minWidth: 44, minHeight: 44),
            icon: const Icon(LucideIcons.scanLine, size: 20),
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
              decoration: InputDecoration(
                prefixIcon: const Icon(LucideIcons.search, size: 18),
                hintText: 'Buscar por código, nombre o marca',
                suffixIcon: (filter.search?.trim().isNotEmpty ?? false)
                    ? IconButton(
                        tooltip: 'Limpiar búsqueda',
                        constraints: const BoxConstraints(minWidth: 44, minHeight: 44),
                        icon: const Icon(LucideIcons.x, size: 18),
                        onPressed: () => ref.read(inventoryFilterProvider.notifier).setSearch(''),
                      )
                    : null,
              ),
              onFieldSubmitted: ref.read(inventoryFilterProvider.notifier).setSearch,
            ),
          ),
          SizedBox(
            height: 52,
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
                loading: () => Skeletonizer(
                  enabled: true,
                  child: ListView.separated(
                    padding: const EdgeInsets.fromLTRB(16, 8, 16, 24),
                    itemCount: 6,
                    separatorBuilder: (_, _) => const SizedBox(height: 10),
                    itemBuilder: (_, i) => _AssetTile(
                      Asset(
                        id: 'skel-$i',
                        code: 'ILK-000$i',
                        name: 'Herramienta de ejemplo industrial',
                        type: AssetType.herramienta,
                        status: AssetStatus.disponible,
                        location: 'Bodega Principal Cartagena',
                      ),
                    ),
                  ),
                ),
                error: (e, _) => ListView(
                  padding: const EdgeInsets.all(24),
                  children: [
                    SilkCard(
                      child: Column(
                        children: [
                          const Icon(LucideIcons.wifiOff, size: 36, color: SilkColors.muted),
                          const SizedBox(height: 12),
                          const Text(
                            'No pudimos cargar el inventario',
                            textAlign: TextAlign.center,
                            style: TextStyle(fontSize: 16, fontWeight: FontWeight.w700),
                          ),
                          const SizedBox(height: 6),
                          Text(
                            humanizeError(
                              e,
                              fallback: 'Revisa tu señal e intenta de nuevo en unos segundos.',
                            ),
                            textAlign: TextAlign.center,
                            style: const TextStyle(color: SilkColors.muted, fontSize: 13.5),
                          ),
                          const SizedBox(height: 16),
                          FilledButton.icon(
                            style: FilledButton.styleFrom(minimumSize: const Size(180, 48)),
                            onPressed: () => ref.invalidate(inventoryProvider),
                            icon: const Icon(LucideIcons.refreshCw, size: 18),
                            label: const Text('Reintentar'),
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
                data: (assets) => assets.isEmpty
                    ? ListView(
                        padding: const EdgeInsets.all(24),
                        children: [
                          SilkCard(
                            child: Column(
                              children: [
                                const Icon(LucideIcons.boxes, size: 38, color: SilkColors.muted),
                                const SizedBox(height: 12),
                                Text(
                                  hasActiveFilter
                                      ? 'No encontramos herramientas con ese filtro'
                                      : 'Todavía no hay herramientas registradas',
                                  textAlign: TextAlign.center,
                                  style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w700),
                                ),
                                const SizedBox(height: 6),
                                Text(
                                  hasActiveFilter
                                      ? 'Toca "Ver todo" para limpiar el filtro o escanea el código QR de la herramienta.'
                                      : 'Toca "Escanear código QR" para buscar una herramienta o desliza hacia abajo para actualizar.',
                                  textAlign: TextAlign.center,
                                  style: const TextStyle(color: SilkColors.muted, fontSize: 13.5),
                                ),
                                const SizedBox(height: 16),
                                Wrap(
                                  spacing: 10,
                                  runSpacing: 10,
                                  alignment: WrapAlignment.center,
                                  children: [
                                    if (hasActiveFilter)
                                      OutlinedButton.icon(
                                        style: OutlinedButton.styleFrom(minimumSize: const Size(140, 44)),
                                        onPressed: () {
                                          ref.read(inventoryFilterProvider.notifier)
                                            ..setStatus(null)
                                            ..setSearch('');
                                        },
                                        icon: const Icon(LucideIcons.rotateCcw, size: 16),
                                        label: const Text('Ver todo'),
                                      ),
                                    FilledButton.icon(
                                      style: FilledButton.styleFrom(minimumSize: const Size(180, 48)),
                                      onPressed: () => context.push('/scan'),
                                      icon: const Icon(LucideIcons.scanLine, size: 18),
                                      label: const Text('Escanear código QR'),
                                    ),
                                  ],
                                ),
                              ],
                            ),
                          ),
                        ],
                      )
                    : ListView.separated(
                        padding: const EdgeInsets.fromLTRB(16, 8, 16, 24),
                        itemCount: assets.length,
                        separatorBuilder: (_, _) => const SizedBox(height: 10),
                        itemBuilder: (_, i) =>
                            _AssetTile(assets[i])
                                .animate()
                                .fadeIn(delay: (i.clamp(0, 8) * 35).ms, duration: 240.ms)
                                .slideY(begin: 0.05, end: 0, curve: Curves.easeOutCubic),
                      ),
              ),
            ),
          ),
        ],
      ),
    );
  }

  void _status(WidgetRef ref, AssetStatus? s) => ref.read(inventoryFilterProvider.notifier).setStatus(s);

  void _showFilterSheet(BuildContext context, WidgetRef ref, AssetStatus? current) {
    showModalBottomSheet<void>(
      context: context,
      useSafeArea: true,
      showDragHandle: true,
      backgroundColor: Colors.white,
      shape: const RoundedRectangleBorder(borderRadius: BorderRadius.vertical(top: Radius.circular(24))),
      builder: (sheetContext) => Padding(
        padding: const EdgeInsets.fromLTRB(20, 4, 20, 28),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            const Text('Filtrar por estado', style: TextStyle(fontSize: 17, fontWeight: FontWeight.w700)),
            const SizedBox(height: 4),
            const Text(
              'Elige qué herramientas quieres ver en la lista.',
              style: TextStyle(fontSize: 13, color: SilkColors.muted),
            ),
            const SizedBox(height: 12),
            _SheetOption(
              label: 'Todos los estados',
              selected: current == null,
              onTap: () {
                _status(ref, null);
                Navigator.of(sheetContext).pop();
              },
            ),
            for (final s in AssetStatus.values.where((s) => s != AssetStatus.baja))
              _SheetOption(
                label: s.label,
                selected: current == s,
                onTap: () {
                  _status(ref, s);
                  Navigator.of(sheetContext).pop();
                },
              ),
          ],
        ),
      ),
    );
  }
}

class _SheetOption extends StatelessWidget {
  const _SheetOption({required this.label, required this.selected, required this.onTap});

  final String label;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) => ListTile(
    minVerticalPadding: 12,
    shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
    tileColor: selected ? SilkColors.primary.withValues(alpha: 0.08) : Colors.transparent,
    title: Text(
      label,
      style: TextStyle(
        fontWeight: selected ? FontWeight.w700 : FontWeight.w500,
        color: selected ? SilkColors.primary : null,
      ),
    ),
    trailing: selected ? const Icon(LucideIcons.check, color: SilkColors.primary, size: 18) : null,
    onTap: onTap,
  );
}

class _FilterChip extends StatelessWidget {
  const _FilterChip({required this.label, required this.selected, required this.onTap});

  final String label;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.symmetric(horizontal: 4, vertical: 4),
    child: ChoiceChip(
      materialTapTargetSize: MaterialTapTargetSize.padded,
      label: Text(label),
      selected: selected,
      onSelected: (_) => onTap(),
    ),
  );
}

bool _isScaffold(Asset asset) =>
    asset.type == AssetType.andamio || asset.code.toUpperCase().startsWith('AND-');

class _AssetTile extends StatelessWidget {
  const _AssetTile(this.asset);

  final Asset asset;

  @override
  Widget build(BuildContext context) => SilkCard(
    padding: const EdgeInsets.all(14),
    onTap: () => context.push('/assets/${asset.id}'),
    child: Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Container(
          width: 44,
          height: 44,
          decoration: BoxDecoration(
            color: StatusChip.colorFor(asset.status).withValues(alpha: 0.1),
            borderRadius: BorderRadius.circular(12),
          ),
          child: _isScaffold(asset)
              ? const Center(child: ScaffoldIcon(size: 30))
              : Icon(LucideIcons.qrCode, color: StatusChip.colorFor(asset.status), size: 22),
        ),
        const SizedBox(width: 12),
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                asset.name,
                maxLines: 2,
                overflow: TextOverflow.ellipsis,
                style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 15),
              ),
              const SizedBox(height: 3),
              Text(
                '${asset.code} · ${asset.location ?? 'Ubicación por definir'}',
                maxLines: 2,
                overflow: TextOverflow.ellipsis,
                style: const TextStyle(color: SilkColors.muted, fontSize: 13),
              ),
              const SizedBox(height: 8),
              Wrap(
                spacing: 8,
                runSpacing: 6,
                children: [StatusChip(asset.status), if (_isScaffold(asset)) const ScaffoldBadge()],
              ),
            ],
          ),
        ),
        const SizedBox(width: 4),
        const Padding(
          padding: EdgeInsets.only(top: 10),
          child: Icon(LucideIcons.chevronRight, size: 18, color: SilkColors.muted),
        ),
      ],
    ),
  );
}
