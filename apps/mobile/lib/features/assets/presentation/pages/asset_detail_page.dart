import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';
import 'package:qr_flutter/qr_flutter.dart';

import '../../../../core/di/core_providers.dart';
import '../../../../core/error/failure.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../core/theme/silk_tokens.dart';
import '../../../../core/utils/formatters.dart';
import '../../../../core/widgets/silk_card.dart';
import '../../../auth/presentation/controllers/auth_controller.dart';
import '../../../catalog/presentation/controllers/catalog_providers.dart';
import '../../domain/entities/asset.dart';
import '../../domain/entities/asset_qr.dart';
import '../../domain/entities/movement_type.dart';
import '../controllers/asset_media_controller.dart';
import '../controllers/asset_providers.dart';
import '../widgets/asset_media_section.dart';
import '../widgets/guided_360_sheet.dart';
import '../widgets/status_chip.dart';

class _MovementEvidence {
  const _MovementEvidence({required this.url, required this.thumbUrl});

  final String url;
  final String thumbUrl;
}

final _assetMovementPhotosProvider =
    FutureProvider.autoDispose.family<Map<String, List<_MovementEvidence>>, String>((ref, id) async {
      try {
        final json = await ref.watch(apiClientProvider).get('/assets/$id/movements');
        final rawItems = json['items'];
        if (rawItems is! List<dynamic>) return const {};
        final map = <String, List<_MovementEvidence>>{};
        for (final entry in rawItems) {
          if (entry is! Map<String, dynamic>) continue;
          final movementId = entry['id']?.toString();
          if (movementId == null || movementId.isEmpty) continue;
          final rawPhotos = entry['photos'];
          if (rawPhotos is! List<dynamic> || rawPhotos.isEmpty) continue;
          final list = <_MovementEvidence>[];
          for (final photo in rawPhotos) {
            if (photo is Map<String, dynamic>) {
              final url = (photo['url'] ??
                      photo['downloadUrl'] ??
                      photo['download_url'] ??
                      photo['thumbUrl'] ??
                      photo['thumb_url'])
                  ?.toString()
                  .trim();
              final thumbUrl = (photo['thumbUrl'] ?? photo['thumb_url'] ?? url)?.toString().trim();
              if (url != null && url.isNotEmpty) {
                list.add(
                  _MovementEvidence(
                    url: url,
                    thumbUrl: (thumbUrl != null && thumbUrl.isNotEmpty) ? thumbUrl : url,
                  ),
                );
              }
            } else if (photo is String && photo.trim().isNotEmpty) {
              final clean = photo.trim();
              list.add(_MovementEvidence(url: clean, thumbUrl: clean));
            }
          }
          if (list.isNotEmpty) map[movementId] = list;
        }
        return map;
      } on Object {
        return const {};
      }
    });

/// Paso 2: ficha del activo con los movimientos permitidos según su estado.
class AssetDetailPage extends ConsumerWidget {
  const AssetDetailPage({required this.assetId, super.key});

  final String assetId;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final asset = ref.watch(assetProvider(assetId));
    return Scaffold(
      appBar: AppBar(title: const Text('Ficha de la herramienta')),
      body: asset.when(
        loading: () => const Center(child: CircularProgressIndicator()),
        error: (e, _) => Center(
          child: Padding(
            padding: const EdgeInsets.all(24),
            child: SilkCard(
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  const Icon(Icons.error_outline, size: 38, color: SilkColors.muted),
                  const SizedBox(height: 12),
                  const Text(
                    'No pudimos abrir esta herramienta',
                    textAlign: TextAlign.center,
                    style: TextStyle(fontSize: 16, fontWeight: FontWeight.w700),
                  ),
                  const SizedBox(height: 6),
                  Text(
                    humanizeError(e, fallback: 'Revisa tu señal e intenta de nuevo en unos segundos.'),
                    textAlign: TextAlign.center,
                    style: const TextStyle(color: SilkColors.muted, fontSize: 13.5),
                  ),
                  const SizedBox(height: 16),
                  FilledButton.icon(
                    style: FilledButton.styleFrom(minimumSize: const Size(180, 48)),
                    onPressed: () => ref.invalidate(assetProvider(assetId)),
                    icon: const Icon(Icons.refresh),
                    label: const Text('Reintentar'),
                  ),
                ],
              ),
            ),
          ),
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
    final movementPhotos =
        ref.watch(_assetMovementPhotosProvider(asset.id)).value ?? const <String, List<_MovementEvidence>>{};
    final allowed = catalog?.allowedFor(asset.status) ?? MovementType.allowedFor(asset.status);
    final canMove = role?.canRegisterMovements ?? false;

    return RefreshIndicator(
      onRefresh: () async {
        ref.invalidate(assetProvider(asset.id));
        ref.invalidate(assetHistoryProvider(asset.id));
        ref.invalidate(_assetMovementPhotosProvider(asset.id));
        ref.invalidate(assetMediaProvider(asset.id));
      },
      child: ListView(
        padding: const EdgeInsets.fromLTRB(20, 8, 20, 32),
        children: [
          Row(
            children: [
              Expanded(child: _PhotoTile(type: asset.type)),
              const SizedBox(width: 12),
              Expanded(
                child: SilkCard(
                  padding: const EdgeInsets.all(12),
                  child: AspectRatio(
                    aspectRatio: 1,
                    child: QrImageView(
                      key: const Key('asset-qr'),
                      data: assetQrPayload(asset.code),
                      padding: EdgeInsets.zero,
                      eyeStyle: const QrEyeStyle(eyeShape: QrEyeShape.square, color: SilkColors.ink),
                      dataModuleStyle: const QrDataModuleStyle(
                        dataModuleShape: QrDataModuleShape.square,
                        color: SilkColors.ink,
                      ),
                    ),
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: 16),
          Text(
            asset.name,
            style: Theme.of(context).textTheme.headlineSmall?.copyWith(fontWeight: FontWeight.w700),
          ),
          Text(
            asset.code,
            style: const TextStyle(
              fontFamily: 'monospace',
              fontSize: 15,
              letterSpacing: 1.5,
              color: SilkColors.muted,
            ),
          ),
          const SizedBox(height: 10),
          Wrap(spacing: 8, runSpacing: 8, children: [StatusChip(asset.status), _Tag(asset.type.label)]),
          const SizedBox(height: 16),
          SilkCard(
            child: Column(
              children: [
                _Fact('Modelo / serial', asset.serial ?? 'Sin registrar'),
                _Fact('Marca', asset.brand ?? 'Sin registrar'),
                _Fact('Proyecto', catalog?.project(asset.currentProjectId)?.display ?? 'Sin asignar'),
                _Fact('Responsable', catalog?.person(asset.currentResponsibleId)?.name ?? 'Sin asignar'),
                _Fact('Ubicación', asset.location ?? 'Por definir'),
                _Fact('Último movimiento', formatDateTime(asset.lastMovementAt)),
              ],
            ),
          ),
          const SizedBox(height: 16),
          AssetMediaSection(
            assetId: asset.id,
            assetName: asset.name,
            canEdit: canMove,
            isScaffold: asset.type == AssetType.andamio || asset.code.toUpperCase().startsWith('AND-'),
          ),
          if (canMove) ...[
            const SizedBox(height: 16),
            _Inspection360Button(
              onTap: () => showGuided360Sheet(context, assetId: asset.id, assetName: asset.name),
            ),
          ],
          if (canMove && allowed.isNotEmpty) ...[
            const SizedBox(height: 20),
            const Text('Registrar movimiento', style: TextStyle(fontSize: 17, fontWeight: FontWeight.w700)),
            const SizedBox(height: 4),
            Text(
              'Acciones disponibles para estado "${asset.status.label}":',
              style: const TextStyle(fontSize: 13, color: SilkColors.muted),
            ),
            const SizedBox(height: 10),
            Column(
              children: [
                for (var i = 0; i < allowed.length; i++) ...[
                  _MovementActionTile(
                    key: Key('move-${allowed[i].apiValue}'),
                    type: allowed[i],
                    onTap: () => context.push('/assets/${asset.id}/move/${allowed[i].apiValue}'),
                  ),
                  if (i < allowed.length - 1) const SizedBox(height: 8),
                ],
              ],
            ),
          ],
          const SizedBox(height: 24),
          const Text('Historial de movimientos', style: TextStyle(fontSize: 17, fontWeight: FontWeight.w700)),
          const SizedBox(height: 10),
          history.when(
            loading: () => const Padding(padding: EdgeInsets.all(16), child: LinearProgressIndicator()),
            error: (_, _) => const SilkCard(
              child: Text(
                'No pudimos cargar el historial ahora. Desliza hacia abajo para intentar de nuevo.',
                style: TextStyle(color: SilkColors.muted, fontSize: 13.5),
              ),
            ),
            data: (items) => items.isEmpty
                ? const SilkCard(
                    child: Text(
                      'Todavía no hay movimientos registrados para esta herramienta.',
                      style: TextStyle(color: SilkColors.muted, fontSize: 13.5),
                    ),
                  )
                : Column(
                    children: [
                      for (var i = 0; i < items.length; i++)
                        _TimelineItem(
                          code: items[i].type.apiValue,
                          title: catalog?.movementType(items[i].type.apiValue).label ?? items[i].type.label,
                          subtitle: [
                            formatDateTime(items[i].occurredAt),
                            catalog?.project(items[i].toProjectId ?? items[i].fromProjectId)?.name,
                            catalog?.person(items[i].responsibleId)?.name,
                            items[i].location,
                          ].whereType<String>().join(' · '),
                          notes: items[i].notes,
                          photos: movementPhotos[items[i].id] ?? const [],
                          last: i == items.length - 1,
                        ),
                    ],
                  ),
          ),
        ],
      ),
    );
  }
}

class _PhotoTile extends StatelessWidget {
  const _PhotoTile({required this.type});

  final AssetType type;

  IconData get _icon => switch (type) {
    AssetType.herramienta => Icons.handyman_outlined,
    AssetType.equipo => Icons.precision_manufacturing_outlined,
    AssetType.andamio => Icons.foundation,
    AssetType.componente => Icons.extension_outlined,
  };

  @override
  Widget build(BuildContext context) => AspectRatio(
    aspectRatio: 1,
    child: Container(
      decoration: BoxDecoration(
        gradient: const LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: [Color(0xFFEFF6FF), Color(0xFFDBEAFE)],
        ),
        borderRadius: BorderRadius.circular(20),
      ),
      child: Icon(_icon, size: 64, color: SilkColors.primary),
    ),
  );
}

class _Tag extends StatelessWidget {
  const _Tag(this.label);

  final String label;

  @override
  Widget build(BuildContext context) => Container(
    padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
    decoration: BoxDecoration(color: const Color(0xFFF1F5F9), borderRadius: BorderRadius.circular(999)),
    child: Text(
      label,
      style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w600, color: SilkColors.muted),
    ),
  );
}

class _Inspection360Button extends StatelessWidget {
  const _Inspection360Button({required this.onTap});

  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) => Material(
    color: SilkColors.primary.withValues(alpha: 0.08),
    borderRadius: BorderRadius.circular(18),
    child: InkWell(
      key: const Key('asset-inspection-360'),
      borderRadius: BorderRadius.circular(18),
      onTap: onTap,
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
        decoration: BoxDecoration(
          borderRadius: BorderRadius.circular(18),
          border: Border.all(color: SilkColors.primary.withValues(alpha: 0.25)),
        ),
        child: Row(
          children: [
            Container(
              width: 42,
              height: 42,
              decoration: BoxDecoration(
                color: SilkColors.primary,
                borderRadius: BorderRadius.circular(12),
              ),
              child: const Icon(LucideIcons.rotate3d, color: Colors.white, size: 22),
            ),
            const SizedBox(width: 12),
            const Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    'Inspección 360°',
                    style: TextStyle(fontSize: 15, fontWeight: FontWeight.w700, color: SilkColors.ink),
                  ),
                  SizedBox(height: 2),
                  Text(
                    'Captura fotos guiadas alrededor de la herramienta.',
                    style: TextStyle(fontSize: 12.5, color: SilkColors.muted),
                  ),
                ],
              ),
            ),
            const Icon(Icons.chevron_right, color: SilkColors.primary),
          ],
        ),
      ),
    ),
  );
}

class _MovementActionTile extends StatelessWidget {
  const _MovementActionTile({required this.type, required this.onTap, super.key});

  final MovementType type;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final style = SilkTokens.forCode(type.apiValue);
    final description = type.description?.trim();

    return Material(
      color: Colors.white,
      borderRadius: BorderRadius.circular(16),
      child: InkWell(
        borderRadius: BorderRadius.circular(16),
        onTap: onTap,
        child: Container(
          padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(16),
            border: Border.all(color: const Color(0xFFE2E8F0)),
          ),
          child: Row(
            children: [
              Container(
                width: 40,
                height: 40,
                decoration: BoxDecoration(
                  color: style.soft,
                  borderRadius: BorderRadius.circular(12),
                ),
                child: Icon(style.icon, color: style.color, size: 20),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        Flexible(
                          child: Text(
                            type.label,
                            style: const TextStyle(
                              fontSize: 14.5,
                              fontWeight: FontWeight.w700,
                              color: SilkColors.ink,
                            ),
                          ),
                        ),
                        if (type.requiresPhotos) ...[
                          const SizedBox(width: 6),
                          Container(
                            padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
                            decoration: BoxDecoration(
                              color: style.soft,
                              borderRadius: BorderRadius.circular(999),
                            ),
                            child: Row(
                              mainAxisSize: MainAxisSize.min,
                              children: [
                                Icon(Icons.photo_camera_outlined, size: 11, color: style.color),
                                const SizedBox(width: 3),
                                Text(
                                  'Foto',
                                  style: TextStyle(
                                    fontSize: 10.5,
                                    fontWeight: FontWeight.w600,
                                    color: style.color,
                                  ),
                                ),
                              ],
                            ),
                          ),
                        ],
                      ],
                    ),
                    if (description != null && description.isNotEmpty) ...[
                      const SizedBox(height: 2),
                      Text(
                        description,
                        maxLines: 2,
                        overflow: TextOverflow.ellipsis,
                        style: const TextStyle(fontSize: 12.5, color: SilkColors.muted),
                      ),
                    ],
                  ],
                ),
              ),
              const SizedBox(width: 8),
              Icon(Icons.chevron_right, color: style.color),
            ],
          ),
        ),
      ),
    );
  }
}

class _TimelineItem extends StatelessWidget {
  const _TimelineItem({
    required this.code,
    required this.title,
    required this.subtitle,
    required this.last,
    this.notes,
    this.photos = const [],
  });

  final String code;
  final String title;
  final String subtitle;
  final String? notes;
  final List<_MovementEvidence> photos;
  final bool last;

  @override
  Widget build(BuildContext context) {
    final color = SilkTokens.forCode(code).color;
    final cleanNotes = notes?.trim();
    return IntrinsicHeight(
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          SizedBox(
            width: 24,
            child: Column(
              children: [
                const SizedBox(height: 4),
                Container(
                  width: 12,
                  height: 12,
                  decoration: BoxDecoration(
                    color: color,
                    shape: BoxShape.circle,
                    border: Border.all(color: Colors.white, width: 2),
                    boxShadow: [BoxShadow(color: color.withValues(alpha: 0.4), blurRadius: 6)],
                  ),
                ),
                if (!last) Expanded(child: Container(width: 2, color: const Color(0xFFE2E8F0))),
              ],
            ),
          ),
          const SizedBox(width: 10),
          Expanded(
            child: Padding(
              padding: const EdgeInsets.only(bottom: 16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    title,
                    style: TextStyle(fontWeight: FontWeight.w700, color: color),
                  ),
                  const SizedBox(height: 2),
                  Text(subtitle, style: const TextStyle(color: SilkColors.muted, fontSize: 13)),
                  if (cleanNotes != null && cleanNotes.isNotEmpty) ...[
                    const SizedBox(height: 6),
                    Container(
                      width: double.infinity,
                      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 8),
                      decoration: BoxDecoration(
                        color: const Color(0xFFF8FAFC),
                        borderRadius: BorderRadius.circular(10),
                        border: Border.all(color: const Color(0xFFE2E8F0)),
                      ),
                      child: Text(
                        cleanNotes,
                        style: const TextStyle(fontSize: 12.5, color: SilkColors.ink),
                      ),
                    ),
                  ],
                  if (photos.isNotEmpty) ...[
                    const SizedBox(height: 8),
                    Row(
                      children: [
                        const Icon(LucideIcons.image, size: 12.5, color: SilkColors.muted),
                        const SizedBox(width: 4),
                        Text(
                          photos.length == 1
                              ? 'Firma / Evidencia'
                              : 'Firma / Evidencia (${photos.length})',
                          style: const TextStyle(
                            fontSize: 11.5,
                            fontWeight: FontWeight.w600,
                            color: SilkColors.muted,
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 6),
                    SizedBox(
                      height: 64,
                      child: ListView.separated(
                        scrollDirection: Axis.horizontal,
                        itemCount: photos.length,
                        separatorBuilder: (_, _) => const SizedBox(width: 8),
                        itemBuilder: (context, index) {
                          final photo = photos[index];
                          return Material(
                            color: Colors.white,
                            borderRadius: BorderRadius.circular(10),
                            child: InkWell(
                              borderRadius: BorderRadius.circular(10),
                              onTap: () => _showTimelineEvidenceDialog(
                                context,
                                photos: photos,
                                initialIndex: index,
                                title: title,
                              ),
                              child: Container(
                                width: 92,
                                height: 64,
                                decoration: BoxDecoration(
                                  color: Colors.white,
                                  borderRadius: BorderRadius.circular(10),
                                  border: Border.all(color: const Color(0xFFE2E8F0)),
                                ),
                                clipBehavior: Clip.antiAlias,
                                child: Image.network(
                                  photo.thumbUrl,
                                  fit: BoxFit.contain,
                                  loadingBuilder: (context, child, progress) {
                                    if (progress == null) return child;
                                    return const Center(
                                      child: SizedBox(
                                        width: 16,
                                        height: 16,
                                        child: CircularProgressIndicator(strokeWidth: 2),
                                      ),
                                    );
                                  },
                                  errorBuilder: (_, _, _) => const ColoredBox(
                                    color: Color(0xFFF8FAFC),
                                    child: Icon(LucideIcons.imageOff, size: 18, color: SilkColors.muted),
                                  ),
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
          ),
        ],
      ),
    );
  }
}

Future<void> _showTimelineEvidenceDialog(
  BuildContext context, {
  required List<_MovementEvidence> photos,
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
                          key: ValueKey<String>(current.url),
                          minScale: 0.8,
                          maxScale: 5,
                          child: Center(
                            child: Image.network(
                              current.url,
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
                                item.thumbUrl,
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
          width: 130,
          child: Text(label, style: const TextStyle(color: SilkColors.muted)),
        ),
        Expanded(
          child: Text(value, style: const TextStyle(fontWeight: FontWeight.w600)),
        ),
      ],
    ),
  );
}
