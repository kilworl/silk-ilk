import 'package:flutter_animate/flutter_animate.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';
import 'package:skeletonizer/skeletonizer.dart';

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

/// Inicio: rol con WoltModalSheet, escaneo rápido, búsqueda, skeletonizer y micro-animaciones.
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
                              style: const TextStyle(
                                fontSize: 20,
                                fontWeight: FontWeight.w700,
                              ),
                            ),
                            const Text(
                              'SILK · Gestión de Activos',
                              style: TextStyle(color: SilkColors.muted),
                            ),
                          ],
                        ),
                      ),
                      if (user != null)
                        _RoleLabel(
                          label: user.role.label,
                          onTap: () => _showAccountSheet(
                            context,
                            name: user.name,
                            roleLabel: user.role.label,
                            online: online,
                            pendingSync: sync.pendingCount,
                          ),
                        ),
                    ],
                  )
                  .animate()
                  .fadeIn(duration: 280.ms)
                  .slideY(begin: -0.06, end: 0, curve: Curves.easeOutCubic),
              const SizedBox(height: 16),
              if (!online) ...[
                const _OfflineBanner()
                    .animate()
                    .fadeIn(duration: 240.ms)
                    .slideY(begin: -0.08, end: 0),
                const SizedBox(height: 12),
              ],
              FilledButton.icon(
                    key: const Key('home-scan'),
                    onPressed: () => context.push('/scan'),
                    icon: const Icon(LucideIcons.scanLine, size: 20),
                    label: const Text('Escanear QR'),
                  )
                  .animate()
                  .fadeIn(delay: 60.ms, duration: 280.ms)
                  .scale(
                    begin: const Offset(0.97, 0.97),
                    end: const Offset(1, 1),
                    curve: Curves.easeOutCubic,
                  ),
              const SizedBox(height: 12),
              SilkCard(
                    key: const Key('home-tracking'),
                    padding: const EdgeInsets.symmetric(
                      horizontal: 16,
                      vertical: 14,
                    ),
                    onTap: () => context.push('/tracking'),
                    child: Row(
                      children: [
                        Container(
                          padding: const EdgeInsets.all(10),
                          decoration: BoxDecoration(
                            color: SilkColors.primary.withValues(alpha: 0.12),
                            borderRadius: BorderRadius.circular(14),
                          ),
                          child: const Icon(
                            LucideIcons.navigation,
                            color: SilkColors.primary,
                            size: 22,
                          ),
                        ),
                        const SizedBox(width: 14),
                        const Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                'Despachos en vivo',
                                style: TextStyle(
                                  fontSize: 16,
                                  fontWeight: FontWeight.w700,
                                ),
                              ),
                              SizedBox(height: 2),
                              Text(
                                'Transmitir GPS y monitorear rutas a Mamonal',
                                style: TextStyle(
                                  fontSize: 12,
                                  color: SilkColors.muted,
                                ),
                              ),
                            ],
                          ),
                        ),
                        const Icon(
                          LucideIcons.chevronRight,
                          size: 20,
                          color: SilkColors.muted,
                        ),
                      ],
                    ),
                  )
                  .animate()
                  .fadeIn(delay: 90.ms, duration: 280.ms)
                  .slideY(begin: 0.05, end: 0, curve: Curves.easeOutCubic),
              const SizedBox(height: 12),
              TextField(
                key: const Key('home-search'),
                textInputAction: TextInputAction.search,
                decoration: const InputDecoration(
                  prefixIcon: Icon(LucideIcons.search, size: 18),
                  hintText: 'Buscar activo por código, nombre o marca',
                ),
                onSubmitted: (text) {
                  ref.read(inventoryFilterProvider.notifier).setSearch(text);
                  context.go('/assets');
                },
              ).animate().fadeIn(delay: 110.ms, duration: 280.ms),
              const SizedBox(height: 16),
              summary.when(
                loading: () => Skeletonizer(
                  enabled: true,
                  child: _Summary(
                    summary: DashboardSummary(
                      totalAssets: 128,
                      movementsToday: 14,
                      fetchedAt: DateTime.now(),
                      fromCache: false,
                      alerts: const {
                        AlertKind.sinDevolver: 3,
                        AlertKind.usoProlongado: 2,
                        AlertKind.mantenimientoProlongado: 1,
                      },
                    ),
                    pendingSync: 0,
                  ),
                ),
                error: (e, _) => SilkCard(
                  child: Text('No se pudieron cargar los indicadores: $e'),
                ),
                data: (s) =>
                    _Summary(summary: s, pendingSync: sync.pendingCount),
              ),
            ],
          ),
        ),
      ),
    );
  }

  void _showAccountSheet(
    BuildContext context, {
    required String name,
    required String roleLabel,
    required bool online,
    required int pendingSync,
  }) {
    showModalBottomSheet<void>(
      context: context,
      useSafeArea: true,
      showDragHandle: true,
      backgroundColor: Colors.white,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
      ),
      builder: (sheetContext) => Padding(
        padding: const EdgeInsets.fromLTRB(20, 4, 20, 28),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Row(
              children: [
                const SilkLogo(size: 44),
                const SizedBox(width: 12),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        name,
                        style: const TextStyle(
                          fontSize: 17,
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                      Text(
                        'Rol activo: $roleLabel',
                        style: const TextStyle(
                          color: SilkColors.muted,
                          fontSize: 13,
                        ),
                      ),
                    ],
                  ),
                ),
                Container(
                  padding: const EdgeInsets.symmetric(
                    horizontal: 10,
                    vertical: 4,
                  ),
                  decoration: BoxDecoration(
                    color: (online ? SilkColors.success : SilkColors.warning)
                        .withValues(alpha: 0.14),
                    borderRadius: BorderRadius.circular(999),
                  ),
                  child: Text(
                    online ? 'En línea' : 'Offline',
                    style: TextStyle(
                      fontSize: 12,
                      fontWeight: FontWeight.w600,
                      color: online
                          ? SilkColors.success
                          : const Color(0xFFB45309),
                    ),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 20),
            ListTile(
              shape: RoundedRectangleBorder(
                borderRadius: BorderRadius.circular(14),
              ),
              tileColor: SilkColors.background,
              leading: const Icon(
                LucideIcons.scanLine,
                color: SilkColors.primary,
              ),
              title: const Text(
                'Escanear activo QR',
                style: TextStyle(fontWeight: FontWeight.w600),
              ),
              trailing: const Icon(LucideIcons.chevronRight, size: 18),
              onTap: () {
                Navigator.of(sheetContext).pop();
                context.push('/scan');
              },
            ),
            const SizedBox(height: 8),
            ListTile(
              shape: RoundedRectangleBorder(
                borderRadius: BorderRadius.circular(14),
              ),
              tileColor: SilkColors.background,
              leading: const Icon(
                LucideIcons.refreshCw,
                color: SilkColors.primary,
              ),
              title: Text(
                pendingSync > 0
                    ? 'Sincronizar ($pendingSync pendientes)'
                    : 'Cola de sincronización',
                style: const TextStyle(fontWeight: FontWeight.w600),
              ),
              trailing: const Icon(LucideIcons.chevronRight, size: 18),
              onTap: () {
                Navigator.of(sheetContext).pop();
                context.go('/sync');
              },
            ),
          ],
        ),
      ),
    );
  }
}

class _RoleLabel extends StatelessWidget {
  const _RoleLabel({required this.label, required this.onTap});

  final String label;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) => Tooltip(
    message: 'Rol de tu cuenta',
    child: InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(999),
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
            const Icon(
              LucideIcons.shieldCheck,
              size: 15,
              color: SilkColors.primary,
            ),
            const SizedBox(width: 6),
            Text(label, style: const TextStyle(fontWeight: FontWeight.w600)),
            const SizedBox(width: 2),
            const Icon(
              LucideIcons.chevronDown,
              size: 16,
              color: SilkColors.muted,
            ),
          ],
        ),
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
        Icon(LucideIcons.wifiOff, color: Color(0xFFB45309), size: 20),
        SizedBox(width: 12),
        Expanded(
          child: Text(
            'Modo Offline Activado – sincroniza al volver la señal',
            style: TextStyle(
              color: Color(0xFF92400E),
              fontWeight: FontWeight.w600,
            ),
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
              child:
                  _Kpi(
                        label: 'Total activos',
                        value: summary.totalAssets,
                        icon: LucideIcons.boxes,
                        color: SilkColors.primary,
                      )
                      .animate()
                      .fadeIn(delay: 140.ms, duration: 300.ms)
                      .slideY(begin: 0.08, end: 0),
            ),
            const SizedBox(width: 12),
            Expanded(
              child:
                  _Kpi(
                        label: 'Movimientos hoy',
                        value: summary.movementsToday,
                        icon: LucideIcons.arrowUpDown,
                        color: const Color(0xFF8B5CF6),
                      )
                      .animate()
                      .fadeIn(delay: 200.ms, duration: 300.ms)
                      .slideY(begin: 0.08, end: 0),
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
                      icon: LucideIcons.cloudUpload,
                      label: 'Movimientos sin enviar',
                      count: pendingSync,
                      onTap: () => context.go('/sync'),
                    ),
                  if (alerts != null) ...[
                    _TaskTile(
                      color: SilkTokens.alertSinDevolver,
                      icon: LucideIcons.triangleAlert,
                      label: AlertKind.sinDevolver.label,
                      count: alerts[AlertKind.sinDevolver] ?? 0,
                    ),
                    _TaskTile(
                      color: SilkTokens.alertUsoProlongado,
                      icon: LucideIcons.clock,
                      label: AlertKind.usoProlongado.label,
                      count: alerts[AlertKind.usoProlongado] ?? 0,
                    ),
                    _TaskTile(
                      color: SilkTokens.alertMantenimiento,
                      icon: LucideIcons.wrench,
                      label: AlertKind.mantenimientoProlongado.label,
                      count: alerts[AlertKind.mantenimientoProlongado] ?? 0,
                    ),
                  ] else if (pendingSync == 0)
                    const ListTile(
                      leading: Icon(
                        LucideIcons.circleCheck,
                        color: SilkColors.success,
                      ),
                      title: Text('Sin tareas pendientes'),
                    ),
                ],
              ),
            )
            .animate()
            .fadeIn(delay: 260.ms, duration: 320.ms)
            .slideY(begin: 0.06, end: 0),
      ],
    );
  }
}

class _Kpi extends StatelessWidget {
  const _Kpi({
    required this.label,
    required this.value,
    required this.icon,
    required this.color,
  });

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
          child: Icon(icon, color: color, size: 22),
        ),
        const SizedBox(height: 12),
        Text(
          '$value',
          style: const TextStyle(fontSize: 28, fontWeight: FontWeight.w800),
        ),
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
      child: Icon(icon, color: color, size: 20),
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
        style: TextStyle(
          color: count > 0 ? Colors.white : SilkColors.muted,
          fontWeight: FontWeight.w700,
        ),
      ),
    ),
  );
}
