import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../../../core/di/core_providers.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../core/theme/silk_tokens.dart';
import '../../../../core/utils/formatters.dart';
import '../../../../core/widgets/silk_card.dart';
import '../../../assets/presentation/controllers/asset_providers.dart';
import '../../../auth/presentation/controllers/auth_controller.dart';
import '../../../movements/presentation/controllers/movement_providers.dart';
import '../../domain/entities/dashboard_summary.dart';
import '../controllers/dashboard_providers.dart';

/// Inicio: rol, escaneo rápido, búsqueda, modo offline, indicadores y tareas.
class HomePage extends ConsumerWidget {
  const HomePage({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final user = ref.watch(authControllerProvider).value?.user;
    final online = ref.watch(onlineStatusProvider).value ?? true;
    final summary = ref.watch(dashboardProvider);
    final sync = ref.watch(syncControllerProvider);

    return Scaffold(
      body: SafeArea(
        child: RefreshIndicator(
          onRefresh: () => ref.refresh(dashboardProvider.future),
          child: ListView(
            padding: const EdgeInsets.fromLTRB(20, 12, 20, 24),
            children: [
              Row(
                children: [
                  const SilkLogo(size: 40),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          'Hola, ${user?.name.split(' ').first ?? ''}',
                          style: const TextStyle(fontSize: 20, fontWeight: FontWeight.w700),
                        ),
                        const Text('SILK · Gestión de Activos', style: TextStyle(color: SilkColors.muted)),
                      ],
                    ),
                  ),
                  if (user != null) _RoleLabel(label: user.role.label),
                ],
              ),
              const SizedBox(height: 16),
              if (!online) ...[const _OfflineBanner(), const SizedBox(height: 12)],
              FilledButton.icon(
                key: const Key('home-scan'),
                onPressed: () => context.push('/scan'),
                icon: const Icon(Icons.qr_code_scanner),
                label: const Text('Escanear QR'),
              ),
              const SizedBox(height: 12),
              TextField(
                key: const Key('home-search'),
                textInputAction: TextInputAction.search,
                decoration: const InputDecoration(
                  prefixIcon: Icon(Icons.search),
                  hintText: 'Buscar activo por código, nombre o marca',
                ),
                onSubmitted: (text) {
                  ref.read(inventoryFilterProvider.notifier).setSearch(text);
                  context.go('/assets');
                },
              ),
              const SizedBox(height: 16),
              summary.when(
                loading: () => const Padding(
                  padding: EdgeInsets.all(24),
                  child: Center(child: CircularProgressIndicator()),
                ),
                error: (e, _) => SilkCard(child: Text('No se pudieron cargar los indicadores: $e')),
                data: (s) => _Summary(summary: s, pendingSync: sync.pendingCount),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _RoleLabel extends StatelessWidget {
  const _RoleLabel({required this.label});

  final String label;

  @override
  Widget build(BuildContext context) => Tooltip(
    message: 'Rol de tu cuenta',
    child: Container(
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(999),
        border: Border.all(color: SilkColors.border),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          const Icon(Icons.badge_outlined, size: 16, color: SilkColors.primary),
          const SizedBox(width: 6),
          Text(label, style: const TextStyle(fontWeight: FontWeight.w600)),
          const Icon(Icons.expand_more, size: 18, color: SilkColors.muted),
        ],
      ),
    ),
  );
}

class _OfflineBanner extends StatelessWidget {
  const _OfflineBanner();

  @override
  Widget build(BuildContext context) => Container(
    key: const Key('offline-banner'),
    padding: const EdgeInsets.all(14),
    decoration: BoxDecoration(
      color: SilkColors.warningSoft,
      borderRadius: BorderRadius.circular(16),
      border: Border.all(color: SilkColors.warning.withValues(alpha: 0.5)),
    ),
    child: const Row(
      children: [
        Icon(Icons.wifi_off, color: Color(0xFFB45309)),
        SizedBox(width: 12),
        Expanded(
          child: Text(
            'Modo Offline Activado – sincroniza al volver la señal',
            style: TextStyle(color: Color(0xFF92400E), fontWeight: FontWeight.w600),
          ),
        ),
      ],
    ),
  );
}

class _Summary extends StatelessWidget {
  const _Summary({required this.summary, required this.pendingSync});

  final DashboardSummary summary;
  final int pendingSync;

  @override
  Widget build(BuildContext context) {
    final alerts = summary.alerts;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Row(
          children: [
            Expanded(
              child: _Kpi(
                label: 'Total activos',
                value: summary.totalAssets,
                icon: Icons.inventory_2_outlined,
                color: SilkColors.primary,
              ),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: _Kpi(
                label: 'Movimientos hoy',
                value: summary.movementsToday,
                icon: Icons.swap_vert,
                color: const Color(0xFF8B5CF6),
              ),
            ),
          ],
        ),
        if (summary.fromCache)
          Padding(
            padding: const EdgeInsets.only(top: 8),
            child: Text(
              'Datos guardados el ${formatDateTime(summary.fetchedAt)}',
              style: const TextStyle(color: SilkColors.muted, fontSize: 12),
            ),
          ),
        const SizedBox(height: 20),
        const Text(
          'Tareas pendientes / alertas',
          style: TextStyle(fontSize: 17, fontWeight: FontWeight.w700),
        ),
        const SizedBox(height: 10),
        SilkCard(
          padding: const EdgeInsets.symmetric(vertical: 4),
          child: Column(
            children: [
              if (pendingSync > 0)
                _TaskTile(
                  color: SilkColors.primary,
                  icon: Icons.cloud_upload_outlined,
                  label: 'Movimientos sin enviar',
                  count: pendingSync,
                  onTap: () => context.go('/sync'),
                ),
              if (alerts != null) ...[
                _TaskTile(
                  color: SilkTokens.alertSinDevolver,
                  icon: Icons.assignment_late_outlined,
                  label: AlertKind.sinDevolver.label,
                  count: alerts[AlertKind.sinDevolver] ?? 0,
                ),
                _TaskTile(
                  color: SilkTokens.alertUsoProlongado,
                  icon: Icons.timer_outlined,
                  label: AlertKind.usoProlongado.label,
                  count: alerts[AlertKind.usoProlongado] ?? 0,
                ),
                _TaskTile(
                  color: SilkTokens.alertMantenimiento,
                  icon: Icons.build_circle_outlined,
                  label: AlertKind.mantenimientoProlongado.label,
                  count: alerts[AlertKind.mantenimientoProlongado] ?? 0,
                ),
              ] else if (pendingSync == 0)
                const ListTile(
                  leading: Icon(Icons.check_circle_outline, color: SilkColors.success),
                  title: Text('Sin tareas pendientes'),
                ),
            ],
          ),
        ),
      ],
    );
  }
}

class _Kpi extends StatelessWidget {
  const _Kpi({required this.label, required this.value, required this.icon, required this.color});

  final String label;
  final int value;
  final IconData icon;
  final Color color;

  @override
  Widget build(BuildContext context) => SilkCard(
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Container(
          padding: const EdgeInsets.all(8),
          decoration: BoxDecoration(
            color: color.withValues(alpha: 0.12),
            borderRadius: BorderRadius.circular(12),
          ),
          child: Icon(icon, color: color),
        ),
        const SizedBox(height: 12),
        Text('$value', style: const TextStyle(fontSize: 28, fontWeight: FontWeight.w800)),
        Text(label, style: const TextStyle(color: SilkColors.muted)),
      ],
    ),
  );
}

class _TaskTile extends StatelessWidget {
  const _TaskTile({
    required this.color,
    required this.icon,
    required this.label,
    required this.count,
    this.onTap,
  });

  final Color color;
  final IconData icon;
  final String label;
  final int count;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) => ListTile(
    onTap: onTap,
    leading: Container(
      padding: const EdgeInsets.all(8),
      decoration: BoxDecoration(
        color: color.withValues(alpha: 0.12),
        borderRadius: BorderRadius.circular(12),
      ),
      child: Icon(icon, color: color),
    ),
    title: Text(label, style: const TextStyle(fontWeight: FontWeight.w600)),
    trailing: Container(
      constraints: const BoxConstraints(minWidth: 32),
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
      decoration: BoxDecoration(
        color: count > 0 ? color : SilkColors.border,
        borderRadius: BorderRadius.circular(999),
      ),
      child: Text(
        '$count',
        textAlign: TextAlign.center,
        style: TextStyle(color: count > 0 ? Colors.white : SilkColors.muted, fontWeight: FontWeight.w700),
      ),
    ),
  );
}
