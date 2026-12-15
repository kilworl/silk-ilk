import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

import '../../../../core/error/failure.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../core/theme/silk_tokens.dart';
import '../../../../core/utils/formatters.dart';
import '../../../../core/widgets/silk_card.dart';
import '../../../assets/domain/entities/movement_type.dart';
import '../../../assets/presentation/widgets/movement_chip.dart';
import '../../../catalog/domain/entities/catalog.dart';
import '../../../catalog/presentation/controllers/catalog_providers.dart';
import '../../data/admin_reports_repository.dart';

/// Feed móvil de movimientos globales, reportes de campo y observaciones (`GET /movements`).
class MovementsFeedPage extends ConsumerStatefulWidget {
  const MovementsFeedPage({super.key});

  @override
  ConsumerState<MovementsFeedPage> createState() => _MovementsFeedPageState();
}

class _MovementsFeedPageState extends ConsumerState<MovementsFeedPage> {
  final TextEditingController _searchController = TextEditingController();

  List<GlobalMovementItem> _items = const [];
  bool _loading = true;
  String? _error;

  String _searchQuery = '';
  bool _onlyWithNotes = false;
  String? _selectedTypeCode;

  @override
  void initState() {
    super.initState();
    unawaited(_loadMovements());
  }

  @override
  void dispose() {
    _searchController.dispose();
    super.dispose();
  }

  Future<void> _loadMovements() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final items = await ref
          .read(adminReportsRepositoryProvider)
          .listMovements(typeCode: _selectedTypeCode, limit: 80);
      if (!mounted) return;
      setState(() {
        _items = items;
        _loading = false;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _error = humanizeError(e);
        _loading = false;
      });
    }
  }

  void _selectType(String? typeCode) {
    if (_selectedTypeCode == typeCode && !_onlyWithNotes) return;
    setState(() {
      _selectedTypeCode = typeCode;
      if (typeCode == null) _onlyWithNotes = false;
    });
    unawaited(_loadMovements());
  }

  void _toggleOnlyNotes() {
    setState(() => _onlyWithNotes = !_onlyWithNotes);
  }

  List<GlobalMovementItem> _filteredItems(Catalog? catalog) {
    return _items.where((item) {
      if (_onlyWithNotes && !item.hasNotes) return false;
      if (_searchQuery.trim().isEmpty) return true;
      final projectName = item.projectName ?? catalog?.project(item.projectId)?.display;
      final responsibleName =
          item.responsibleName ??
          catalog?.person(item.responsibleId)?.name ??
          item.performedByName ??
          catalog?.person(item.performedById)?.name;
      final typeLabel = catalog?.movementType(item.typeCode).label ?? MovementType.parse(item.typeCode).label;
      return item.matchesSearch(
        _searchQuery,
        resolvedProjectName: projectName,
        resolvedResponsibleName: responsibleName,
        resolvedTypeLabel: typeLabel,
      );
    }).toList();
  }

  @override
  Widget build(BuildContext context) {
    final catalog = ref.watch(catalogProvider).value;
    final movementTypes = (catalog?.movementTypes ?? MovementType.builtIns).where((t) => t.active).toList();
    final filtered = _filteredItems(catalog);
    final notesCount = _items.where((item) => item.hasNotes).length;

    return Scaffold(
      appBar: AppBar(
        title: const Text('Movimientos y reportes'),
        actions: [
          IconButton(
            tooltip: 'Actualizar',
            onPressed: _loading ? null : () => unawaited(_loadMovements()),
            icon: const Icon(LucideIcons.refreshCw, size: 20),
          ),
        ],
      ),
      body: Column(
        children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 4, 16, 10),
            child: TextField(
              controller: _searchController,
              onChanged: (value) => setState(() => _searchQuery = value),
              textInputAction: TextInputAction.search,
              decoration: InputDecoration(
                hintText: 'Buscar equipo, código, obra o nota...',
                prefixIcon: const Icon(LucideIcons.search, size: 18, color: SilkColors.muted),
                suffixIcon: _searchQuery.isEmpty
                    ? null
                    : IconButton(
                        tooltip: 'Limpiar búsqueda',
                        onPressed: () {
                          _searchController.clear();
                          setState(() => _searchQuery = '');
                        },
                        icon: const Icon(LucideIcons.x, size: 18, color: SilkColors.muted),
                      ),
              ),
            ),
          ),
          SizedBox(
            height: 44,
            child: ListView(
              scrollDirection: Axis.horizontal,
              padding: const EdgeInsets.symmetric(horizontal: 16),
              children: [
                _FilterPill(
                  label: 'Todos',
                  selected: _selectedTypeCode == null && !_onlyWithNotes,
                  onTap: () => _selectType(null),
                ),
                const SizedBox(width: 8),
                _FilterPill(
                  label: notesCount > 0 ? 'Con observaciones ($notesCount)' : 'Con observaciones',
                  icon: LucideIcons.messageSquareText,
                  selected: _onlyWithNotes,
                  accentColor: SilkColors.warning,
                  onTap: _toggleOnlyNotes,
                ),
                for (final type in movementTypes) ...[
                  const SizedBox(width: 8),
                  _FilterPill(
                    label: type.label,
                    selected: _selectedTypeCode == type.apiValue,
                    accentColor: SilkTokens.forCode(type.apiValue).color,
                    onTap: () => _selectType(_selectedTypeCode == type.apiValue ? null : type.apiValue),
                  ),
                ],
              ],
            ),
          ),
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 10, 16, 6),
            child: Row(
              children: [
                Text(
                  '${filtered.length} ${filtered.length == 1 ? 'registro' : 'registros'}',
                  style: const TextStyle(fontSize: 12.5, fontWeight: FontWeight.w600, color: SilkColors.muted),
                ),
                if (notesCount > 0) ...[
                  const SizedBox(width: 8),
                  Container(
                    padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                    decoration: BoxDecoration(
                      color: SilkColors.warningSoft,
                      borderRadius: BorderRadius.circular(999),
                    ),
                    child: Text(
                      '$notesCount con notas',
                      style: const TextStyle(
                        fontSize: 11.5,
                        fontWeight: FontWeight.w700,
                        color: Color(0xFF92400E),
                      ),
                    ),
                  ),
                ],
              ],
            ),
          ),
          Expanded(
            child: RefreshIndicator(
              onRefresh: _loadMovements,
              child: _buildBody(filtered, catalog),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildBody(List<GlobalMovementItem> items, Catalog? catalog) {
    if (_loading && _items.isEmpty) {
      return const Center(child: CircularProgressIndicator());
    }
    if (_error != null && _items.isEmpty) {
      return ListView(
        physics: const AlwaysScrollableScrollPhysics(),
        padding: const EdgeInsets.all(20),
        children: [
          _ErrorStateCard(
            message: _error!,
            onRetry: () => unawaited(_loadMovements()),
          ),
        ],
      );
    }
    if (items.isEmpty) {
      return ListView(
        physics: const AlwaysScrollableScrollPhysics(),
        padding: const EdgeInsets.all(20),
        children: [
          SilkCard(
            padding: const EdgeInsets.all(24),
            child: Column(
              children: [
                const Icon(LucideIcons.clipboardList, size: 36, color: SilkColors.muted),
                const SizedBox(height: 12),
                Text(
                  _onlyWithNotes
                      ? 'No hay movimientos con observaciones en este filtro.'
                      : 'No se encontraron movimientos.',
                  textAlign: TextAlign.center,
                  style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w700, color: SilkColors.ink),
                ),
                const SizedBox(height: 6),
                const Text(
                  'Prueba cambiando el filtro o desliza hacia abajo para actualizar.',
                  textAlign: TextAlign.center,
                  style: TextStyle(fontSize: 13, color: SilkColors.muted),
                ),
              ],
            ),
          ),
        ],
      );
    }

    return ListView.separated(
      physics: const AlwaysScrollableScrollPhysics(),
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
      itemCount: items.length,
      separatorBuilder: (_, _) => const SizedBox(height: 12),
      itemBuilder: (context, index) {
        final item = items[index];
        final type = catalog?.movementType(item.typeCode) ?? MovementType.parse(item.typeCode);
        final projectLabel = item.projectName ?? catalog?.project(item.projectId)?.display;
        final responsibleLabel =
            item.responsibleName ??
            catalog?.person(item.responsibleId)?.name ??
            item.performedByName ??
            catalog?.person(item.performedById)?.name;
        return _MovementFeedCard(
          item: item,
          typeLabel: type.label,
          projectLabel: projectLabel,
          responsibleLabel: responsibleLabel,
          onTap: item.assetId.isEmpty ? null : () => context.push('/assets/${item.assetId}'),
        );
      },
    );
  }
}

class _MovementFeedCard extends StatelessWidget {
  const _MovementFeedCard({
    required this.item,
    required this.typeLabel,
    this.projectLabel,
    this.responsibleLabel,
    this.onTap,
  });

  final GlobalMovementItem item;
  final String typeLabel;
  final String? projectLabel;
  final String? responsibleLabel;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    final style = SilkTokens.forCode(item.typeCode);
    final validPhotos = item.photos
        .where((photo) => (photo.displayUrl ?? photo.url)?.trim().isNotEmpty ?? false)
        .toList();

    return SilkCard(
      onTap: onTap,
      padding: const EdgeInsets.all(14),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              MovementIcon(code: item.typeCode, size: 38),
              const SizedBox(width: 10),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        Flexible(
                          child: Container(
                            padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                            decoration: BoxDecoration(
                              color: style.soft,
                              borderRadius: BorderRadius.circular(999),
                            ),
                            child: Text(
                              typeLabel,
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                              style: TextStyle(
                                color: style.color,
                                fontSize: 11.5,
                                fontWeight: FontWeight.w700,
                              ),
                            ),
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 4),
                    Text(
                      formatDateTime(item.occurredAt),
                      style: const TextStyle(fontSize: 12, color: SilkColors.muted),
                    ),
                  ],
                ),
              ),
              if (onTap != null) const Icon(LucideIcons.chevronRight, size: 18, color: SilkColors.muted),
            ],
          ),
          const SizedBox(height: 12),
          Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                item.assetName,
                style: const TextStyle(
                  fontSize: 15,
                  fontWeight: FontWeight.w700,
                  color: SilkColors.ink,
                ),
              ),
              const SizedBox(height: 2),
              Text(
                'Código: ${item.assetCode}',
                style: const TextStyle(fontSize: 12.5, color: SilkColors.muted),
              ),
            ],
          ),
          if (item.hasNotes) ...[
            const SizedBox(height: 10),
            Container(
              width: double.infinity,
              padding: const EdgeInsets.all(10),
              decoration: BoxDecoration(
                color: SilkColors.warningSoft.withValues(alpha: 0.7),
                borderRadius: BorderRadius.circular(12),
                border: Border.all(color: SilkColors.warning.withValues(alpha: 0.35)),
              ),
              child: Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const Padding(
                    padding: EdgeInsets.only(top: 1),
                    child: Icon(LucideIcons.messageSquareText, size: 16, color: Color(0xFFB45309)),
                  ),
                  const SizedBox(width: 8),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        const Text(
                          'Observaciones',
                          style: TextStyle(
                            fontSize: 11,
                            fontWeight: FontWeight.w700,
                            color: Color(0xFF92400E),
                          ),
                        ),
                        const SizedBox(height: 2),
                        Text(
                          item.notes!,
                          style: const TextStyle(fontSize: 13, color: SilkColors.ink, height: 1.35),
                        ),
                      ],
                    ),
                  ),
                ],
              ),
            ),
          ],
          if (validPhotos.isNotEmpty) ...[
            const SizedBox(height: 10),
            _EvidenceGalleryStrip(
              photos: validPhotos,
              onOpen: (index) => _showEvidenceDialog(
                context,
                photos: validPhotos,
                initialIndex: index,
                title: '${item.assetName} · $typeLabel',
              ),
            ),
          ],
          if (responsibleLabel != null || projectLabel != null || item.location != null) ...[
            const SizedBox(height: 10),
            const Divider(height: 1, color: SilkColors.border),
            const SizedBox(height: 10),
            Wrap(
              spacing: 12,
              runSpacing: 6,
              children: [
                if (responsibleLabel != null)
                  _MetaLabel(icon: LucideIcons.user, text: responsibleLabel!),
                if (projectLabel != null)
                  _MetaLabel(icon: LucideIcons.folderKanban, text: projectLabel!),
                if (item.location != null)
                  _MetaLabel(icon: LucideIcons.mapPin, text: item.location!),
              ],
            ),
          ],
        ],
      ),
    );
  }
}

class _EvidenceGalleryStrip extends StatelessWidget {
  const _EvidenceGalleryStrip({
    required this.photos,
    required this.onOpen,
  });

  final List<MovementPhotoItem> photos;
  final ValueChanged<int> onOpen;

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Row(
          children: [
            const Icon(LucideIcons.image, size: 13.5, color: SilkColors.muted),
            const SizedBox(width: 5),
            Text(
              photos.length == 1 ? 'Firma / Evidencia' : 'Firma / Evidencia (${photos.length})',
              style: const TextStyle(
                fontSize: 11.5,
                fontWeight: FontWeight.w700,
                color: SilkColors.muted,
              ),
            ),
            const Spacer(),
            const Text(
              'Toca para ampliar',
              style: TextStyle(fontSize: 11, color: SilkColors.muted),
            ),
          ],
        ),
        const SizedBox(height: 6),
        SizedBox(
          height: 84,
          child: ListView.separated(
            scrollDirection: Axis.horizontal,
            itemCount: photos.length,
            separatorBuilder: (_, _) => const SizedBox(width: 8),
            itemBuilder: (context, index) {
              final photo = photos[index];
              final thumbUrl = photo.displayUrl ?? photo.url!;
              return Material(
                color: Colors.white,
                borderRadius: BorderRadius.circular(12),
                child: InkWell(
                  borderRadius: BorderRadius.circular(12),
                  onTap: () => onOpen(index),
                  child: Container(
                    width: 116,
                    height: 84,
                    decoration: BoxDecoration(
                      color: Colors.white,
                      borderRadius: BorderRadius.circular(12),
                      border: Border.all(color: SilkColors.border),
                    ),
                    clipBehavior: Clip.antiAlias,
                    child: Stack(
                      fit: StackFit.expand,
                      children: [
                        Image.network(
                          thumbUrl,
                          fit: BoxFit.contain,
                          loadingBuilder: (context, child, progress) {
                            if (progress == null) return child;
                            return const Center(
                              child: SizedBox(
                                width: 18,
                                height: 18,
                                child: CircularProgressIndicator(strokeWidth: 2),
                              ),
                            );
                          },
                          errorBuilder: (_, _, _) => const ColoredBox(
                            color: SilkColors.background,
                            child: Icon(LucideIcons.imageOff, size: 20, color: SilkColors.muted),
                          ),
                        ),
                        Positioned(
                          right: 5,
                          bottom: 5,
                          child: Container(
                            padding: const EdgeInsets.all(4),
                            decoration: BoxDecoration(
                              color: SilkColors.ink.withValues(alpha: 0.65),
                              borderRadius: BorderRadius.circular(8),
                            ),
                            child: const Icon(LucideIcons.maximize2, size: 11, color: Colors.white),
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
              );
            },
          ),
        ),
      ],
    );
  }
}

Future<void> _showEvidenceDialog(
  BuildContext context, {
  required List<MovementPhotoItem> photos,
  required int initialIndex,
  required String title,
}) async {
  var currentIndex = initialIndex.clamp(0, photos.length - 1);
  await showDialog<void>(
    context: context,
    barrierColor: Colors.black.withValues(alpha: 0.9),
    builder: (dialogContext) {
      return StatefulBuilder(
        builder: (context, setDialogState) {
          final current = photos[currentIndex];
          final fullUrl = current.url ?? current.displayUrl!;
          return Dialog(
            insetPadding: const EdgeInsets.all(12),
            backgroundColor: Colors.transparent,
            child: SafeArea(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Row(
                    children: [
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              title,
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                              style: const TextStyle(
                                color: Colors.white,
                                fontSize: 15,
                                fontWeight: FontWeight.w700,
                              ),
                            ),
                            Text(
                              photos.length > 1
                                  ? 'Firma / Evidencia · ${currentIndex + 1} de ${photos.length} · Pellizca para zoom'
                                  : 'Firma / Evidencia · Pellizca para zoom',
                              style: TextStyle(
                                color: Colors.white.withValues(alpha: 0.78),
                                fontSize: 12,
                              ),
                            ),
                          ],
                        ),
                      ),
                      const SizedBox(width: 8),
                      IconButton(
                        tooltip: 'Cerrar',
                        onPressed: () => Navigator.of(dialogContext).pop(),
                        style: IconButton.styleFrom(
                          backgroundColor: Colors.white.withValues(alpha: 0.16),
                          foregroundColor: Colors.white,
                        ),
                        icon: const Icon(LucideIcons.x, size: 20),
                      ),
                    ],
                  ),
                  const SizedBox(height: 12),
                  Expanded(
                    child: ClipRRect(
                      borderRadius: BorderRadius.circular(18),
                      child: Container(
                        color: Colors.white,
                        child: InteractiveViewer(
                          key: ValueKey<String>(fullUrl),
                          minScale: 0.8,
                          maxScale: 5,
                          child: Center(
                            child: Image.network(
                              fullUrl,
                              fit: BoxFit.contain,
                              loadingBuilder: (context, child, progress) {
                                if (progress == null) return child;
                                return const Center(child: CircularProgressIndicator());
                              },
                              errorBuilder: (_, _, _) => const Center(
                                child: Column(
                                  mainAxisSize: MainAxisSize.min,
                                  children: [
                                    Icon(LucideIcons.imageOff, size: 36, color: SilkColors.muted),
                                    SizedBox(height: 8),
                                    Text(
                                      'No pudimos cargar la imagen',
                                      style: TextStyle(color: SilkColors.muted),
                                    ),
                                  ],
                                ),
                              ),
                            ),
                          ),
                        ),
                      ),
                    ),
                  ),
                  if (photos.length > 1) ...[
                    const SizedBox(height: 12),
                    SizedBox(
                      height: 60,
                      child: ListView.separated(
                        scrollDirection: Axis.horizontal,
                        itemCount: photos.length,
                        separatorBuilder: (_, _) => const SizedBox(width: 8),
                        itemBuilder: (context, idx) {
                          final item = photos[idx];
                          final thumbUrl = item.displayUrl ?? item.url!;
                          final selected = idx == currentIndex;
                          return GestureDetector(
                            onTap: () => setDialogState(() => currentIndex = idx),
                            child: Container(
                              width: 78,
                              decoration: BoxDecoration(
                                color: Colors.white,
                                borderRadius: BorderRadius.circular(10),
                                border: Border.all(
                                  color: selected ? SilkColors.primary : Colors.white.withValues(alpha: 0.35),
                                  width: selected ? 2.5 : 1,
                                ),
                              ),
                              clipBehavior: Clip.antiAlias,
                              child: Image.network(
                                thumbUrl,
                                fit: BoxFit.contain,
                                errorBuilder: (_, _, _) => const Icon(
                                  LucideIcons.imageOff,
                                  size: 16,
                                  color: SilkColors.muted,
                                ),
                              ),
                            ),
                          );
                        },
                      ),
                    ),
                  ],
                ],
              ),
            ),
          );
        },
      );
    },
  );
}

class _MetaLabel extends StatelessWidget {
  const _MetaLabel({required this.icon, required this.text});

  final IconData icon;
  final String text;

  @override
  Widget build(BuildContext context) {
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        Icon(icon, size: 13.5, color: SilkColors.muted),
        const SizedBox(width: 5),
        Flexible(
          child: Text(
            text,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: const TextStyle(fontSize: 12.5, fontWeight: FontWeight.w500, color: SilkColors.ink),
          ),
        ),
      ],
    );
  }
}

class _FilterPill extends StatelessWidget {
  const _FilterPill({
    required this.label,
    required this.selected,
    required this.onTap,
    this.icon,
    this.accentColor = SilkColors.primary,
  });

  final String label;
  final bool selected;
  final VoidCallback onTap;
  final IconData? icon;
  final Color accentColor;

  @override
  Widget build(BuildContext context) {
    return Material(
      color: selected ? accentColor : SilkColors.surface,
      borderRadius: BorderRadius.circular(999),
      child: InkWell(
        borderRadius: BorderRadius.circular(999),
        onTap: onTap,
        child: Container(
          padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(999),
            border: Border.all(color: selected ? accentColor : SilkColors.border),
          ),
          child: Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              if (icon != null) ...[
                Icon(icon, size: 14, color: selected ? Colors.white : accentColor),
                const SizedBox(width: 6),
              ],
              Text(
                label,
                style: TextStyle(
                  fontSize: 12.5,
                  fontWeight: FontWeight.w600,
                  color: selected ? Colors.white : SilkColors.ink,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _ErrorStateCard extends StatelessWidget {
  const _ErrorStateCard({required this.message, required this.onRetry});

  final String message;
  final VoidCallback onRetry;

  @override
  Widget build(BuildContext context) {
    return SilkCard(
      padding: const EdgeInsets.all(20),
      child: Column(
        children: [
          const Icon(LucideIcons.circleAlert, size: 34, color: SilkColors.danger),
          const SizedBox(height: 10),
          Text(
            message,
            textAlign: TextAlign.center,
            style: const TextStyle(fontSize: 14, color: SilkColors.ink),
          ),
          const SizedBox(height: 14),
          FilledButton.icon(
            onPressed: onRetry,
            icon: const Icon(LucideIcons.refreshCw, size: 16),
            label: const Text('Reintentar'),
          ),
        ],
      ),
    );
  }
}
