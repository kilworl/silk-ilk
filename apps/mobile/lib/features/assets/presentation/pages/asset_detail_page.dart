import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

import '../../../../core/utils/formatters.dart';
import '../../../auth/presentation/controllers/auth_controller.dart';
import '../../../catalog/presentation/controllers/catalog_providers.dart';
import '../../domain/entities/asset.dart';
import '../../domain/entities/movement_type.dart';
import '../controllers/asset_providers.dart';
import '../controllers/guided_360_controller.dart';
import '../controllers/model_3d_provider.dart';

import 'package:qr_flutter/qr_flutter.dart';

import '../../../../core/theme/app_theme.dart';
import '../../../../core/theme/silk_tokens.dart';
import '../../../../core/widgets/silk_card.dart';
import '../../domain/entities/asset_qr.dart';
import '../widgets/movement_chip.dart';
import '../widgets/status_chip.dart';
import 'asset_3d_viewer_page.dart';
import 'guided_360_camera_page.dart';
import 'inspection_360_viewer_page.dart';

/// Paso 2: ficha del activo con los movimientos permitidos según su estado.
class AssetDetailPage extends ConsumerWidget {
  const AssetDetailPage({required this.assetId, super.key});

  final String assetId;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final asset = ref.watch(assetProvider(assetId));
    return Scaffold(
      appBar: AppBar(title: const Text('Detalle de activo')),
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
    final model3d = ref.watch(assetModel3dProvider(asset.id)).value;
    final inspection360 = ref.watch(assetInspection360Provider(asset.id)).value;
    final draftShots = ref.watch(guided360Provider(asset.id)).shots;
    final hasModel360 = (inspection360 != null && inspection360.frames.isNotEmpty) || draftShots.length >= guided360MinShots;
    final allowed = catalog?.allowedFor(asset.status) ?? MovementType.allowedFor(asset.status);
    final canMove = role?.canRegisterMovements ?? false;

    return RefreshIndicator(
      onRefresh: () async {
        ref.invalidate(assetProvider(asset.id));
        ref.invalidate(assetHistoryProvider(asset.id));
        ref.invalidate(assetModel3dProvider(asset.id));
        ref.invalidate(assetInspection360Provider(asset.id));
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
                _Fact('Modelo / serial', asset.serial ?? '—'),
                _Fact('Marca', asset.brand ?? '—'),
                _Fact('Proyecto', catalog?.project(asset.currentProjectId)?.display ?? '—'),
                _Fact('Responsable', catalog?.person(asset.currentResponsibleId)?.name ?? '—'),
                _Fact('Ubicación', asset.location ?? '—'),
                _Fact('Último movimiento', formatDateTime(asset.lastMovementAt)),
              ],
            ),
          ),
          const SizedBox(height: 16),
          SilkCard(
            onTap: () => Navigator.of(context, rootNavigator: true).push(
              MaterialPageRoute<void>(
                builder: (_) => Asset3dViewerPage(
                  assetName: asset.name,
                  assetType: asset.type,
                  remoteUrl: model3d?.url,
                  uploadedByName: model3d?.uploadedByName,
                ),
              ),
            ),
            child: Row(
              children: [
                Container(
                  padding: const EdgeInsets.all(10),
                  decoration: BoxDecoration(
                    color: const Color(0xFF0EA5E9).withValues(alpha: 0.14),
                    borderRadius: BorderRadius.circular(14),
                  ),
                  child: const Icon(LucideIcons.box, color: Color(0xFF0284C7)),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      const Text(
                        'Ver modelo 3D y AR',
                        style: TextStyle(fontWeight: FontWeight.w700),
                      ),
                      Text(
                        model3d != null
                            ? 'Modelo 3D propio (.glb) · Ábrelo en 3D o proyéctalo con la cámara AR'
                            : 'Modelo 3D fotorrealista · Gíralo o proyéctalo en tu espacio con cámara AR',
                        style: const TextStyle(fontSize: 12, color: SilkColors.muted),
                      ),
                    ],
                  ),
                ),
                const Icon(LucideIcons.chevronRight, color: SilkColors.muted, size: 18),
              ],
            ),
          ),
          if (hasModel360) ...[
            const SizedBox(height: 16),
            SilkCard(
              onTap: () => Navigator.of(context, rootNavigator: true).push(
                MaterialPageRoute<void>(
                  builder: (_) => Inspection360ViewerPage(
                    assetName: asset.name,
                    remote: inspection360,
                    localPaths: inspection360 == null ? draftShots : null,
                  ),
                ),
              ),
              child: Row(
                children: [
                  Container(
                    padding: const EdgeInsets.all(10),
                    decoration: BoxDecoration(
                      color: const Color(0xFF16A34A).withValues(alpha: 0.12),
                      borderRadius: BorderRadius.circular(14),
                    ),
                    child: const Icon(LucideIcons.rotate3d, color: Color(0xFF16A34A)),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        const Text('Ver modelo 360°', style: TextStyle(fontWeight: FontWeight.w700)),
                        Text(
                          inspection360 != null
                              ? '${inspection360.frames.length} vistas guardadas · Arrastra para girar el equipo'
                              : '${draftShots.length} vistas en borrador local · Toca para girar',
                          style: const TextStyle(fontSize: 12, color: SilkColors.muted),
                        ),
                      ],
                    ),
                  ),
                  const Icon(LucideIcons.chevronRight, color: SilkColors.muted, size: 18),
                ],
              ),
            ),
          ],
          if (canMove) ...[
            const SizedBox(height: 16),
            SilkCard(
              onTap: () async {
                final messenger = ScaffoldMessenger.maybeOf(context);
                final saved = await Navigator.of(context, rootNavigator: true).push<bool>(
                  MaterialPageRoute(
                    fullscreenDialog: true,
                    builder: (_) => Guided360CameraPage(assetId: asset.id, assetName: asset.name),
                  ),
                );
                if (saved == true) {
                  messenger?.showSnackBar(
                    const SnackBar(
                      content: Text('Inspección 360° guardada. Ya puedes verla y marcar defectos en la web.'),
                    ),
                  );
                }
              },
              child: Row(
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
                  const Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text('Captura 360° guiada', style: TextStyle(fontWeight: FontWeight.w700)),
                        Text(
                          'Toma 4–8 ángulos reales alrededor del equipo para revisar defectos en la web',
                          style: TextStyle(fontSize: 12, color: SilkColors.muted),
                        ),
                      ],
                    ),
                  ),
                  const Icon(LucideIcons.chevronRight, color: SilkColors.muted, size: 18),
                ],
              ),
            ),
          ],
          if (canMove && allowed.isNotEmpty) ...[
            const SizedBox(height: 20),
            const Text('Registrar movimiento', style: TextStyle(fontSize: 17, fontWeight: FontWeight.w700)),
            const SizedBox(height: 10),
            Wrap(
              spacing: 8,
              runSpacing: 8,
              children: [
                for (final type in allowed)
                  MovementChip(
                    key: Key('move-${type.apiValue}'),
                    code: type.apiValue,
                    label: type.label,
                    onTap: () => context.push('/assets/${asset.id}/move/${type.apiValue}'),
                  ),
              ],
            ),
          ],
          const SizedBox(height: 24),
          const Text('Historial de movimientos', style: TextStyle(fontSize: 17, fontWeight: FontWeight.w700)),
          const SizedBox(height: 10),
          history.when(
            loading: () => const Padding(padding: EdgeInsets.all(16), child: LinearProgressIndicator()),
            error: (e, _) =>
                Padding(padding: const EdgeInsets.all(8), child: Text('Historial no disponible: $e')),
            data: (items) => items.isEmpty
                ? const Padding(padding: EdgeInsets.all(8), child: Text('Sin movimientos.'))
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

class _TimelineItem extends StatelessWidget {
  const _TimelineItem({required this.code, required this.title, required this.subtitle, required this.last});

  final String code;
  final String title;
  final String subtitle;
  final bool last;

  @override
  Widget build(BuildContext context) {
    final color = SilkTokens.forCode(code).color;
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
                ],
              ),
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
