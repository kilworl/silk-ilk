import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';
import 'package:qr_flutter/qr_flutter.dart';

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
import '../widgets/movement_chip.dart';
import '../widgets/status_chip.dart';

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
    final allowed = catalog?.allowedFor(asset.status) ?? MovementType.allowedFor(asset.status);
    final canMove = role?.canRegisterMovements ?? false;

    return RefreshIndicator(
      onRefresh: () async {
        ref.invalidate(assetProvider(asset.id));
        ref.invalidate(assetHistoryProvider(asset.id));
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
          if (canMove && allowed.isNotEmpty) ...[
            const SizedBox(height: 20),
            const Text('Registrar movimiento', style: TextStyle(fontSize: 17, fontWeight: FontWeight.w700)),
            const SizedBox(height: 4),
            const Text(
              'Toca la acción que vas a realizar con esta herramienta:',
              style: TextStyle(fontSize: 13, color: SilkColors.muted),
            ),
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
