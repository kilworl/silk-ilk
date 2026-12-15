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
import '../../../catalog/domain/entities/catalog.dart';
import '../../../catalog/presentation/controllers/catalog_providers.dart';
import '../../data/admin_reports_repository.dart';

/// Pantalla móvil de alertas operativas (`GET /alerts`), equivalente a `/alertas` en web.
class AlertsPage extends ConsumerStatefulWidget {
  const AlertsPage({super.key});

  @override
  ConsumerState<AlertsPage> createState() => _AlertsPageState();
}

class _AlertsPageState extends ConsumerState<AlertsPage> {
  List<AlertItem> _alerts = const [];
  bool _loading = true;
  String? _error;
  String? _selectedKind;

  @override
  void initState() {
    super.initState();
    unawaited(_loadAlerts());
  }

  Future<void> _loadAlerts() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final alerts = await ref.read(adminReportsRepositoryProvider).listAlerts();
      if (!mounted) return;
      setState(() {
        _alerts = alerts;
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

  int _countByKind(String kind) => _alerts.where((a) => a.type == kind).length;

  @override
  Widget build(BuildContext context) {
    final catalog = ref.watch(catalogProvider).value;
    final visible = _selectedKind == null
        ? _alerts
        : _alerts.where((alert) => alert.type == _selectedKind).toList();

    final sinDevolverCount = _countByKind(AlertItem.typeSinDevolver);
    final usoProlongadoCount = _countByKind(AlertItem.typeUsoProlongado);
    final mantenimientoCount = _countByKind(AlertItem.typeMantenimientoProlongado);

    return Scaffold(
      appBar: AppBar(
        title: const Text('Alertas operativas'),
        actions: [
          IconButton(
            tooltip: 'Actualizar',
            onPressed: _loading ? null : () => unawaited(_loadAlerts()),
            icon: const Icon(LucideIcons.refreshCw, size: 20),
          ),
        ],
      ),
      body: Column(
        children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 4, 16, 10),
            child: Row(
              children: [
                Expanded(
                  child: _SummaryMetricTile(
                    label: 'Sin devolver',
                    count: sinDevolverCount,
                    color: SilkColors.danger,
                  ),
                ),
                const SizedBox(width: 8),
                Expanded(
                  child: _SummaryMetricTile(
                    label: 'Uso prolongado',
                    count: usoProlongadoCount,
                    color: SilkColors.orange,
                  ),
                ),
                const SizedBox(width: 8),
                Expanded(
                  child: _SummaryMetricTile(
                    label: 'Taller',
                    count: mantenimientoCount,
                    color: SilkColors.warning,
                  ),
                ),
              ],
            ),
          ),
          SizedBox(
            height: 44,
            child: ListView(
              scrollDirection: Axis.horizontal,
              padding: const EdgeInsets.symmetric(horizontal: 16),
              children: [
                _AlertFilterChip(
                  label: 'Todas (${_alerts.length})',
                  selected: _selectedKind == null,
                  color: SilkColors.primary,
                  onTap: () => setState(() => _selectedKind = null),
                ),
                const SizedBox(width: 8),
                _AlertFilterChip(
                  label: 'Sin devolver ($sinDevolverCount)',
                  selected: _selectedKind == AlertItem.typeSinDevolver,
                  color: SilkColors.danger,
                  onTap: () => setState(() {
                    _selectedKind = _selectedKind == AlertItem.typeSinDevolver
                        ? null
                        : AlertItem.typeSinDevolver;
                  }),
                ),
                const SizedBox(width: 8),
                _AlertFilterChip(
                  label: 'Uso prolongado ($usoProlongadoCount)',
                  selected: _selectedKind == AlertItem.typeUsoProlongado,
                  color: SilkColors.orange,
                  onTap: () => setState(() {
                    _selectedKind = _selectedKind == AlertItem.typeUsoProlongado
                        ? null
                        : AlertItem.typeUsoProlongado;
                  }),
                ),
                const SizedBox(width: 8),
                _AlertFilterChip(
                  label: 'Mantenimiento ($mantenimientoCount)',
                  selected: _selectedKind == AlertItem.typeMantenimientoProlongado,
                  color: SilkColors.warning,
                  onTap: () => setState(() {
                    _selectedKind = _selectedKind == AlertItem.typeMantenimientoProlongado
                        ? null
                        : AlertItem.typeMantenimientoProlongado;
                  }),
                ),
              ],
            ),
          ),
          const SizedBox(height: 8),
          Expanded(
            child: RefreshIndicator(
              onRefresh: _loadAlerts,
              child: _buildBody(visible, catalog),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildBody(List<AlertItem> alerts, Catalog? catalog) {
    if (_loading && _alerts.isEmpty) {
      return const Center(child: CircularProgressIndicator());
    }
    if (_error != null && _alerts.isEmpty) {
      return ListView(
        physics: const AlwaysScrollableScrollPhysics(),
        padding: const EdgeInsets.all(20),
        children: [
          SilkCard(
            padding: const EdgeInsets.all(20),
            child: Column(
              children: [
                const Icon(LucideIcons.circleAlert, size: 34, color: SilkColors.danger),
                const SizedBox(height: 10),
                Text(
                  _error!,
                  textAlign: TextAlign.center,
                  style: const TextStyle(fontSize: 14, color: SilkColors.ink),
                ),
                const SizedBox(height: 14),
                FilledButton.icon(
                  onPressed: () => unawaited(_loadAlerts()),
                  icon: const Icon(LucideIcons.refreshCw, size: 16),
                  label: const Text('Reintentar'),
                ),
              ],
            ),
          ),
        ],
      );
    }
    if (alerts.isEmpty) {
      return ListView(
        physics: const AlwaysScrollableScrollPhysics(),
        padding: const EdgeInsets.all(20),
        children: [
          SilkCard(
            padding: const EdgeInsets.all(24),
            child: Column(
              children: [
                const Icon(LucideIcons.circleCheck, size: 38, color: SilkColors.success),
                const SizedBox(height: 12),
                Text(
                  _selectedKind == null
                      ? 'Todo al día: no hay alertas pendientes en este momento.'
                      : 'No hay alertas activas para esta categoría.',
                  textAlign: TextAlign.center,
                  style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w700, color: SilkColors.ink),
                ),
                const SizedBox(height: 6),
                const Text(
                  'Desliza hacia abajo si deseas volver a comprobar.',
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
      itemCount: alerts.length,
      separatorBuilder: (_, _) => const SizedBox(height: 12),
      itemBuilder: (context, index) {
        final alert = alerts[index];
        final projectLabel = alert.projectName ?? catalog?.project(alert.projectId)?.display ?? 'Sin proyecto';
        final responsibleLabel =
            alert.responsibleName ?? catalog?.person(alert.responsibleId)?.name ?? 'Sin asignar';
        return _AlertCard(
          alert: alert,
          projectLabel: projectLabel,
          responsibleLabel: responsibleLabel,
          onTap: alert.assetId.isEmpty ? null : () => context.push('/assets/${alert.assetId}'),
        );
      },
    );
  }
}

Color _alertColor(String type) => switch (type) {
  AlertItem.typeSinDevolver => SilkTokens.alertSinDevolver,
  AlertItem.typeUsoProlongado => SilkTokens.alertUsoProlongado,
  AlertItem.typeMantenimientoProlongado => SilkTokens.alertMantenimiento,
  _ => SilkColors.warning,
};

IconData _alertIcon(String type) => switch (type) {
  AlertItem.typeSinDevolver => LucideIcons.triangleAlert,
  AlertItem.typeUsoProlongado => LucideIcons.clockAlert,
  AlertItem.typeMantenimientoProlongado => LucideIcons.wrench,
  _ => LucideIcons.bellRing,
};

class _AlertCard extends StatelessWidget {
  const _AlertCard({
    required this.alert,
    required this.projectLabel,
    required this.responsibleLabel,
    this.onTap,
  });

  final AlertItem alert;
  final String projectLabel;
  final String responsibleLabel;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    final color = _alertColor(alert.type);
    final icon = _alertIcon(alert.type);

    return SilkCard(
      onTap: onTap,
      padding: const EdgeInsets.all(14),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
                decoration: BoxDecoration(
                  color: color.withValues(alpha: 0.12),
                  borderRadius: BorderRadius.circular(999),
                ),
                child: Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Icon(icon, size: 14, color: color),
                    const SizedBox(width: 6),
                    Text(
                      alert.label,
                      style: TextStyle(
                        fontSize: 12,
                        fontWeight: FontWeight.w700,
                        color: color,
                      ),
                    ),
                  ],
                ),
              ),
              const Spacer(),
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                decoration: BoxDecoration(
                  color: SilkColors.background,
                  borderRadius: BorderRadius.circular(999),
                  border: Border.all(color: SilkColors.border),
                ),
                child: Text(
                  alert.daysLabel,
                  style: TextStyle(
                    fontSize: 12,
                    fontWeight: FontWeight.w700,
                    color: color,
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: 12),
          Row(
            children: [
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      alert.assetName,
                      style: const TextStyle(
                        fontSize: 15.5,
                        fontWeight: FontWeight.w700,
                        color: SilkColors.ink,
                      ),
                    ),
                    const SizedBox(height: 2),
                    Text(
                      'Código: ${alert.assetCode}',
                      style: const TextStyle(fontSize: 12.5, color: SilkColors.muted),
                    ),
                  ],
                ),
              ),
              if (onTap != null) const Icon(LucideIcons.chevronRight, size: 18, color: SilkColors.muted),
            ],
          ),
          if (alert.detail != null) ...[
            const SizedBox(height: 8),
            Text(
              alert.detail!,
              style: const TextStyle(fontSize: 12.5, color: SilkColors.muted),
            ),
          ],
          const SizedBox(height: 10),
          const Divider(height: 1, color: SilkColors.border),
          const SizedBox(height: 10),
          Row(
            children: [
              Expanded(
                child: _DetailField(label: 'Proyecto', value: projectLabel),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: _DetailField(label: 'Responsable', value: responsibleLabel),
              ),
            ],
          ),
          if (alert.since != null) ...[
            const SizedBox(height: 8),
            Row(
              children: [
                const Icon(LucideIcons.calendarClock, size: 13.5, color: SilkColors.muted),
                const SizedBox(width: 6),
                Text(
                  'Desde: ${formatDateTime(alert.since)}',
                  style: const TextStyle(fontSize: 12, color: SilkColors.muted),
                ),
              ],
            ),
          ],
        ],
      ),
    );
  }
}

class _DetailField extends StatelessWidget {
  const _DetailField({required this.label, required this.value});

  final String label;
  final String value;

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          label,
          style: const TextStyle(fontSize: 11, fontWeight: FontWeight.w600, color: SilkColors.muted),
        ),
        const SizedBox(height: 2),
        Text(
          value,
          maxLines: 1,
          overflow: TextOverflow.ellipsis,
          style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w600, color: SilkColors.ink),
        ),
      ],
    );
  }
}

class _SummaryMetricTile extends StatelessWidget {
  const _SummaryMetricTile({
    required this.label,
    required this.count,
    required this.color,
  });

  final String label;
  final int count;
  final Color color;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 10),
      decoration: BoxDecoration(
        color: SilkColors.surface,
        borderRadius: BorderRadius.circular(14),
        border: Border.all(color: SilkColors.border),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            '$count',
            style: TextStyle(fontSize: 20, fontWeight: FontWeight.w800, color: color),
          ),
          const SizedBox(height: 2),
          Text(
            label,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: const TextStyle(fontSize: 11, fontWeight: FontWeight.w600, color: SilkColors.muted),
          ),
        ],
      ),
    );
  }
}

class _AlertFilterChip extends StatelessWidget {
  const _AlertFilterChip({
    required this.label,
    required this.selected,
    required this.color,
    required this.onTap,
  });

  final String label;
  final bool selected;
  final Color color;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return Material(
      color: selected ? color : SilkColors.surface,
      borderRadius: BorderRadius.circular(999),
      child: InkWell(
        borderRadius: BorderRadius.circular(999),
        onTap: onTap,
        child: Container(
          padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(999),
            border: Border.all(color: selected ? color : SilkColors.border),
          ),
          child: Text(
            label,
            style: TextStyle(
              fontSize: 12.5,
              fontWeight: FontWeight.w600,
              color: selected ? Colors.white : SilkColors.ink,
            ),
          ),
        ),
      ),
    );
  }
}
